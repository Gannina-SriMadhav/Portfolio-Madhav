import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X, RefreshCw, AlertCircle } from 'lucide-react';

interface QRScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onClose: () => void;
}

export const QRScanner: React.FC<QRScannerProps> = ({ onScanSuccess, onClose }) => {
  const qrReaderRef = useRef<Html5Qrcode | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [cameraState, setCameraState] = useState<'requesting' | 'active' | 'error'>('requesting');
  const [cameras, setCameras] = useState<{ id: string; label: string }[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');

  const READER_ID = 'qr-video-reader';

  useEffect(() => {
    // Start camera stream on component mount
    let isMounted = true;

    const startScanner = async () => {
      try {
        setCameraState('requesting');
        setScanError(null);

        // Get available cameras
        const devices = await Html5Qrcode.getCameras();
        if (!isMounted) return;

        if (devices && devices.length > 0) {
          setCameras(devices);
          
          // Default to back/environment camera if available, else first camera
          const backCam = devices.find(d => d.label.toLowerCase().includes('back') || d.label.toLowerCase().includes('environment'));
          const targetCamId = backCam ? backCam.id : devices[0].id;
          
          setSelectedCameraId(targetCamId);
          initializeAndStart(targetCamId);
        } else {
          setCameraState('error');
          setScanError('No cameras detected. Make sure your camera is connected and enabled.');
        }
      } catch (err: any) {
        console.error('Camera access failed', err);
        if (isMounted) {
          setCameraState('error');
          setScanError(err?.message || 'Failed to access camera. Please allow camera permissions.');
        }
      }
    };

    startScanner();

    return () => {
      isMounted = false;
      stopScanner();
    };
  }, []);

  const initializeAndStart = async (cameraId: string) => {
    try {
      if (qrReaderRef.current) {
        await stopScanner();
      }

      const html5Qrcode = new Html5Qrcode(READER_ID);
      qrReaderRef.current = html5Qrcode;

      await html5Qrcode.start(
        cameraId,
        {
          fps: 10,
          qrbox: (width, height) => {
            const size = Math.min(width, height) * 0.7;
            return { width: size, height: size };
          },
        },
        (decodedText) => {
          // Success callback
          stopScanner().then(() => {
            onScanSuccess(decodedText);
          });
        },
        () => {
          // Silent validation updates (ignored to keep UI quiet)
        }
      );

      setCameraState('active');
    } catch (err: any) {
      console.error('Failed to start scanner:', err);
      setCameraState('error');
      setScanError(err?.message || 'Error running the QR scanner module.');
    }
  };

  const stopScanner = async () => {
    if (qrReaderRef.current && qrReaderRef.current.isScanning) {
      try {
        await qrReaderRef.current.stop();
      } catch (err) {
        console.error('Error stopping scanner:', err);
      }
    }
    qrReaderRef.current = null;
  };

  const handleCameraChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const camId = e.target.value;
    setSelectedCameraId(camId);
    initializeAndStart(camId);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/90 z-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl relative">
        
        {/* Header bar */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800">
          <div className="flex items-center gap-2 text-slate-100 font-bold">
            <Camera size={18} className="text-brand-400" />
            <span>Scan QR Code</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Video stream container */}
        <div className="relative aspect-square bg-black flex items-center justify-center overflow-hidden">
          {/* Reader Target Div */}
          <div id={READER_ID} className="w-full h-full object-cover" />

          {/* Camera Loading Overlay */}
          {cameraState === 'requesting' && (
            <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center text-slate-400 gap-3">
              <RefreshCw className="animate-spin text-brand-400" size={32} />
              <p className="text-sm">Accessing camera...</p>
            </div>
          )}

          {/* Camera Frame Viewfinder (Only when active) */}
          {cameraState === 'active' && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              {/* Scan HUD Overlay */}
              <div className="w-[70%] h-[70%] border-2 border-dashed border-brand-400 rounded-2xl relative">
                {/* Horizontal scanner beam line */}
                <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-brand-400 to-transparent shadow-[0_0_8px_#38bdf8] animate-bounce duration-[2000ms]" style={{ animationTimingFunction: 'linear' }} />
              </div>
            </div>
          )}

          {/* Scanner Errors Overlay */}
          {cameraState === 'error' && (
            <div className="absolute inset-0 bg-slate-900 p-6 flex flex-col items-center justify-center text-center gap-4">
              <AlertCircle className="text-red-500" size={40} />
              <h4 className="font-bold text-slate-100">Camera Access Blocked</h4>
              <p className="text-xs text-slate-400 max-w-xs">{scanError}</p>
              <button
                onClick={() => initializeAndStart(selectedCameraId)}
                className="py-2 px-4 gradient-btn rounded-xl text-xs"
              >
                Retry
              </button>
            </div>
          )}
        </div>

        {/* Footer controls: Camera picker */}
        {cameras.length > 1 && cameraState === 'active' && (
          <div className="p-4 border-t border-slate-800 bg-slate-900/50 flex flex-col gap-1.5">
            <label htmlFor="cam-select" className="text-xs text-slate-500 font-semibold uppercase">Switch Camera</label>
            <select
              id="cam-select"
              value={selectedCameraId}
              onChange={handleCameraChange}
              className="bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-slate-200 outline-none focus:border-brand-500"
            >
              {cameras.map((cam) => (
                <option key={cam.id} value={cam.id}>
                  {cam.label || `Camera ${cameras.indexOf(cam) + 1}`}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </div>
  );
};
