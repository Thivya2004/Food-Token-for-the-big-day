import { useCallback, useEffect, useRef, useState, FormEvent } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  CameraOff,
  Flame,
  ImagePlus,
  Leaf,
  Search,
} from 'lucide-react';
import { MealType } from '../types';
import { normalizePhone } from '../utils/storage';

interface QrScannerPanelProps {
  onDecodedQr: (raw: string, method: 'camera' | 'photo') => void;
  onManualServe: (phone: string, meal: MealType) => void;
  paused: boolean;
}

export function QrScannerPanel({
  onDecodedQr,
  onManualServe,
  paused,
}: QrScannerPanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cooldownRef = useRef<number>(0);
  const pausedRef = useRef<boolean>(paused);
  const onDecodedQrRef = useRef(onDecodedQr);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    onDecodedQrRef.current = onDecodedQr;
  }, [onDecodedQr]);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [photoStatus, setPhotoStatus] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [manualPhone, setManualPhone] = useState('');
  const [manualMeal, setManualMeal] = useState<MealType>('veg');

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (!pausedRef.current && video.readyState === video.HAVE_ENOUGH_DATA) {
      const now = Date.now();
      if (now > cooldownRef.current) {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        if (vw > 0 && vh > 0) {
          const scale = Math.min(1, 640 / Math.max(vw, vh));
          const w = Math.floor(vw * scale);
          const h = Math.floor(vh * scale);
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, w, h);
            const imageData = ctx.getImageData(0, 0, w, h);
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'dontInvert',
            });
            if (code && code.data) {
              cooldownRef.current = now + 1800;
              onDecodedQrRef.current(code.data, 'camera');
            }
          }
        }
      }
    }

    rafRef.current = requestAnimationFrame(scanFrame);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setPhotoError(null);

    if (!window.isSecureContext) {
      setCameraError(
        'Live camera needs an HTTPS link. Use the Take photo / Upload QR option below instead.'
      );
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Camera is not available in this browser. Try Chrome/Safari or use Take photo / Upload QR.'
      );
      return;
    }

    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      // Attach stream once element renders
      setTimeout(() => {
        if (videoRef.current && streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
          videoRef.current
            .play()
            .then(() => {
              rafRef.current = requestAnimationFrame(scanFrame);
            })
            .catch(() => {
              setCameraError('Could not start video preview. Please try again.');
              stopCamera();
            });
        }
      }, 40);
    } catch {
      setCameraError(
        'Camera permission was denied or no camera was found. Allow camera access in browser settings or use Take photo / Upload QR.'
      );
      stopCamera();
    }
  }, [scanFrame, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoError(null);
    setPhotoStatus('Reading QR code from image…');

    try {
      const imgUrl = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('load failed'));
        el.src = imgUrl;
      });
      URL.revokeObjectURL(imgUrl);

      const tempCanvas = document.createElement('canvas');
      const ctx = tempCanvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('no context');

      // Try several scales for high-resolution phone photos
      const maxDims = [1000, 1600, 640];
      let decoded: string | null = null;

      for (const maxDim of maxDims) {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.floor(img.width * scale));
        const h = Math.max(1, Math.floor(img.height * scale));
        tempCanvas.width = w;
        tempCanvas.height = h;
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const code = jsQR(imageData.data, w, h, {
          inversionAttempts: 'attemptBoth',
        });
        if (code && code.data) {
          decoded = code.data;
          break;
        }
      }

      setPhotoStatus(null);
      if (decoded) {
        onDecodedQr(decoded, 'photo');
      } else {
        setPhotoError(
          'No QR code found in that photo. Make sure the QR code is sharp, well-lit, and fills the frame.'
        );
      }
    } catch {
      setPhotoStatus(null);
      setPhotoError('Could not read that image. Please try another photo.');
    }
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    const digits = normalizePhone(manualPhone);
    if (digits.length !== 10) return;
    onManualServe(digits, manualMeal);
    setManualPhone('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Primary Scanner Area */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-lg font-bold text-stone-900">QR Scanner</h3>
            <p className="text-sm text-stone-600">
              Scan with the live camera or take a photo of the student&apos;s QR.
            </p>
          </div>
        </div>

        {/* Camera Viewport */}
        <div className="relative w-full aspect-[4/3] max-h-[340px] rounded-2xl bg-stone-900 overflow-hidden flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${
              cameraActive ? 'block' : 'hidden'
            }`}
          />
          <canvas ref={canvasRef} className="hidden" />

          {cameraActive ? (
            <>
              {/* Subtle targeting frame */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <div className="relative w-[210px] h-[210px] rounded-2xl border-2 border-amber-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] overflow-hidden">
                  <div className="mb-scan-line absolute left-2 right-2 top-0 h-[3px] bg-amber-400 rounded-full shadow-[0_0_12px_rgba(253,203,16,0.9)]" />
                </div>
              </div>
              {paused && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-sm font-semibold">
                  Paused while viewing result…
                </div>
              )}
            </>
          ) : (
            <div className="text-center px-6 py-8 text-stone-300">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-white/10 flex items-center justify-center mb-3 text-amber-300">
                <Camera size={28} />
              </div>
              <p className="font-semibold text-white">Camera is off</p>
              <p className="mt-1 text-xs text-stone-400 max-w-xs mx-auto">
                Tap Start camera to scan live tokens, or use Take photo / Upload QR below.
              </p>
            </div>
          )}
        </div>

        {/* Scanner Actions */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              className="h-12 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Camera size={18} />
              <span>Start live camera</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="h-12 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <CameraOff size={18} />
              <span>Stop camera</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-12 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ImagePlus size={18} />
            <span>Take photo / Upload QR</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePhotoFile}
            className="hidden"
          />
        </div>

        {photoStatus && (
          <p className="mt-3 text-sm font-medium text-stone-600">{photoStatus}</p>
        )}

        {(cameraError || photoError) && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-sm"
          >
            <AlertCircle size={18} className="shrink-0 mt-0.5 text-amber-600" />
            <span>{cameraError || photoError}</span>
          </div>
        )}

        <p className="mt-3 text-xs text-stone-500">
          Live camera scanning requires an <span className="font-mono">https</span> link and camera permission.
        </p>
      </div>

      {/* Manual Phone Fallback */}
      <div className="lg:col-span-5 bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-xs">
        <h3 className="text-lg font-bold text-stone-900">Manual check-in</h3>
        <p className="mt-1 text-sm text-stone-600">
          If a phone screen is cracked or unreadable, look up the student by their 10-digit phone number.
        </p>

        <form onSubmit={handleManualSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="manual-phone"
              className="block text-sm font-semibold text-stone-800 mb-1.5"
            >
              Student phone number
            </label>
            <input
              id="manual-phone"
              type="tel"
              inputMode="numeric"
              value={manualPhone}
              onChange={(e) =>
                setManualPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
              }
              placeholder="10-digit number"
              maxLength={10}
              className="w-full h-11 px-3.5 rounded-xl bg-stone-50 border border-stone-300 font-mono text-stone-900 focus:outline-none focus:bg-white focus:border-amber-500 focus:ring-3 focus:ring-amber-200"
            />
          </div>

          <div>
            <span className="block text-sm font-semibold text-stone-800 mb-1.5">
              Meal type
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setManualMeal('veg')}
                className={`h-11 rounded-xl border-2 text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  manualMeal === 'veg'
                    ? 'border-green-700 bg-green-50 text-green-900'
                    : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                }`}
              >
                <Leaf size={16} />
                Veg
              </button>
              <button
                type="button"
                onClick={() => setManualMeal('non-veg')}
                className={`h-11 rounded-xl border-2 text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  manualMeal === 'non-veg'
                    ? 'border-red-700 bg-red-50 text-red-900'
                    : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                }`}
              >
                <Flame size={16} />
                Non-Veg
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={manualPhone.length !== 10}
            className="w-full h-11 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:bg-stone-300 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Search size={16} />
            <span>Check &amp; serve</span>
          </button>
        </form>
      </div>
    </div>
  );
}
