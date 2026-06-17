import React, { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { IconUpload } from '../Icons';

export default function DropZone({ onFiles, accept, maxFiles = 1, children, icon, text, hint }) {
  const onDrop = useCallback(
    accepted => { if (accepted.length) onFiles(maxFiles === 1 ? accepted : accepted); },
    [onFiles, maxFiles]
  );
  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop, accept, maxFiles, multiple: maxFiles > 1 });

  return (
    <div {...getRootProps()} className={`dropzone ${isDragActive ? 'drag-active' : ''} ${children ? 'has-file' : ''}`}>
      <input {...getInputProps()} />
      {children || (
        <>
          <div className="dz-icon">{icon || <IconUpload />}</div>
          <div className="dz-text">{isDragActive ? '松开鼠标以上传文件' : (text || '拖拽文件到此处，或点击选择')}</div>
          {hint && <div className="dz-hint">{hint}</div>}
        </>
      )}
    </div>
  );
}
