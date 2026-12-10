/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ChatAttachment } from '../types.ts';

interface CameraViewfinderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (attachment: ChatAttachment) => void;
}

export const CameraViewfinderModal: React.FC<CameraViewfinderModalProps> = ({
  isOpen,
  onClose,
  onCapture,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  // Stop camera media stream
  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  // Initialize camera stream
  const startCamera = useCallback(async (facing: 'user' | 'environment') => {
    stopStream();
    setIsInitializing(true);
    setErrorMsg(null);
    setCapturedDataUrl(null);

    try {
      // Check available video devices
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter((d) => d.kind === 'videoinput');
      setHasMultipleCameras(videoDevices.length > 1);

      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setIsInitializing(false);
    } catch (err: any) {
      console.warn('Camera access issue:', err);
      setErrorMsg(
        err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Please allow camera access in your browser settings.'
          : 'Unable to connect to camera device.'
      );
      setIsInitializing(false);
    }
  }, [stopStream]);

  useEffect(() => {
    if (isOpen) {
      startCamera(facingMode);
    } else {
      stopStream();
      setCapturedDataUrl(null);
    }
    return () => {
      stopStream();
    };
  }, [isOpen, facingMode, startCamera, stopStream]);

  // Handle snap photo
  const handleSnap = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Flip horizontally if facingMode is user (selfie)
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedDataUrl(dataUrl);
    stopStream();
  };

  // Retake photo
  const handleRetake = () => {
    setCapturedDataUrl(null);
    startCamera(facingMode);
  };

  // Use captured photo
  const handleUsePhoto = () => {
    if (!capturedDataUrl) return;

    // Approximate byte size from dataUrl
    const approxSize = Math.round((capturedDataUrl.length * 3) / 4);
    const attachment: ChatAttachment = {
      id: 'photo_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      name: `Camera_Capture_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`,
      size: approxSize,
      type: 'image',
      mimeType: 'image/jpeg',
      dataUrl: capturedDataUrl,
      dimensions: {
        width: 1280,
        height: 720,
      },
    };

    onCapture(attachment);
    onClose();
  };

  // Flip camera
  const handleFlip = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  if (!isOpen) return null;

  return (
    <div className="camera-modal-overlay" role="dialog" aria-modal="true" aria-label="Camera Viewfinder">
      <div className="camera-modal-box">
        {/* Header */}
        <div className="camera-modal-header">
          <span className="camera-modal-title">Take Photo</span>
          <button type="button" className="camera-modal-close" onClick={onClose} aria-label="Close camera">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Viewfinder area */}
        <div className="camera-viewfinder-wrap">
          {errorMsg ? (
            <div className="camera-error-notice">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <p>{errorMsg}</p>
            </div>
          ) : capturedDataUrl ? (
            <img src={capturedDataUrl} alt="Captured preview" className="camera-captured-img" />
          ) : (
            <>
              {isInitializing && (
                <div className="camera-loading">
                  <div className="camera-spinner" />
                  <span>Starting camera…</span>
                </div>
              )}
              <video
                ref={videoRef}
                playsInline
                autoPlay
                muted
                className={`camera-video-elem ${facingMode === 'user' ? 'mirror' : ''}`}
              />
            </>
          )}
        </div>

        {/* Footer controls */}
        <div className="camera-modal-footer">
          {capturedDataUrl ? (
            <div className="camera-decision-row">
              <button type="button" className="camera-btn-secondary" onClick={handleRetake}>
                Retake
              </button>
              <button type="button" className="camera-btn-primary" onClick={handleUsePhoto}>
                Use Photo
              </button>
            </div>
          ) : (
            <div className="camera-shutter-row">
              {hasMultipleCameras && (
                <button
                  type="button"
                  className="camera-flip-btn"
                  onClick={handleFlip}
                  title="Switch camera"
                  aria-label="Switch camera"
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M20 10c0-4.418-3.582-8-8-8s-8 3.582-8 8c0 2.21 1.005 4.186 2.586 5.586L4 20h6v-6l-2.414 2.414C6.602 15.228 6 13.684 6 12c0-3.314 2.686-6 6-6s6 2.686 6 6c0 1.684-.602 3.228-1.586 4.414L18.828 18.83C20.198 16.586 20 12.87 20 10z" />
                  </svg>
                </button>
              )}

              <button
                type="button"
                className="camera-shutter-btn"
                onClick={handleSnap}
                disabled={isInitializing || !!errorMsg}
                aria-label="Snap photo"
                title="Take picture"
              >
                <div className="camera-shutter-inner" />
              </button>

              {hasMultipleCameras && <div className="camera-spacer" />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
