/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect } from 'react';
import { ChatAttachment } from '../types.ts';

interface AddToChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddAttachments: (attachments: ChatAttachment[]) => void;
  onRequestCameraViewfinder: () => void;
}

export const AddToChatModal: React.FC<AddToChatModalProps> = ({
  isOpen,
  onClose,
  onAddAttachments,
  onRequestCameraViewfinder,
}) => {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Process chosen files into ChatAttachment items
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, forcedType?: 'image' | 'file') => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const newAttachments: ChatAttachment[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const isImg = forcedType === 'image' || file.type.startsWith('image/');
      const id = 'att_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);

      if (isImg) {
        // Read image as Data URL and determine natural dimensions
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(file);
        });

        // Determine image dimensions
        const dimensions = await new Promise<{ width: number; height: number }>((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
          img.onerror = () => resolve({ width: 0, height: 0 });
          img.src = dataUrl;
        });

        newAttachments.push({
          id,
          name: file.name || `photo_${Date.now()}.jpg`,
          size: file.size,
          type: 'image',
          mimeType: file.type || 'image/jpeg',
          dataUrl,
          dimensions,
        });
      } else {
        // Text / document file
        let textContent: string | undefined = undefined;
        const isTextLikely =
          file.type.startsWith('text/') ||
          /\.(txt|md|csv|json|js|ts|jsx|tsx|py|html|css|xml|yaml|yml|log|sh)$/i.test(file.name);

        if (isTextLikely && file.size < 2 * 1024 * 1024) {
          textContent = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => resolve('');
            reader.readAsText(file);
          });
        }

        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });

        newAttachments.push({
          id,
          name: file.name,
          size: file.size,
          type: 'file',
          mimeType: file.type || 'application/octet-stream',
          dataUrl,
          textContent,
        });
      }
    }

    if (newAttachments.length > 0) {
      onAddAttachments(newAttachments);
    }

    // Reset input value so same file can be selected again
    e.target.value = '';
    onClose();
  };

  const handleCameraClick = () => {
    // If browser supports getUserMedia, launch our interactive in-app viewfinder!
    if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
      onRequestCameraViewfinder();
      onClose();
    } else {
      // Fallback directly to native camera input
      cameraInputRef.current?.click();
    }
  };

  const handlePhotosClick = () => {
    photoInputRef.current?.click();
  };

  const handleFilesClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <>
      {/* Hidden file inputs for hardware/OS file pickers */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => handleFileChange(e, 'image')}
      />
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => handleFileChange(e, 'image')}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="*,.pdf,.txt,.md,.doc,.docx,.csv,.json,.py,.js,.html,.ts,.xml"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => handleFileChange(e, 'file')}
      />

      {/* Dimmed backdrop */}
      <div className="add-sheet-overlay" onClick={onClose} aria-hidden="true" />

      {/* Slide-up bottom sheet */}
      <div
        className="add-sheet-container"
        role="dialog"
        aria-modal="true"
        aria-label="Add to chat"
      >
        {/* Top pill drag handle */}
        <div className="sheet-handle" />

        {/* Sheet header with close button and centered title */}
        <div className="add-sheet-header">
          <button
            type="button"
            className="add-sheet-close"
            onClick={onClose}
            aria-label="Close add menu"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
          <h2 className="add-sheet-title">Add to chat</h2>
          <div className="add-sheet-spacer" aria-hidden="true" />
        </div>

        {/* 3 Action Cards matching the screenshot */}
        <div className="add-sheet-grid">
          {/* Card 1: Camera */}
          <button
            type="button"
            className="add-option-card"
            onClick={handleCameraClick}
          >
            <div className="add-option-circle">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </div>
            <span className="add-option-label">Camera</span>
          </button>

          {/* Card 2: Photos */}
          <button
            type="button"
            className="add-option-card"
            onClick={handlePhotosClick}
          >
            <div className="add-option-circle">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="18" height="18" rx="3" ry="3" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
            </div>
            <span className="add-option-label">Photos</span>
          </button>

          {/* Card 3: Files */}
          <button
            type="button"
            className="add-option-card"
            onClick={handleFilesClick}
          >
            <div className="add-option-circle">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="12" y1="18" x2="12" y2="12" />
                <polyline points="9 15 12 12 15 15" />
              </svg>
            </div>
            <span className="add-option-label">Files</span>
          </button>
        </div>
      </div>
    </>
  );
};
