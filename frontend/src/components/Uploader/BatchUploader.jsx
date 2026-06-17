import React from 'react';
import DropZone from './DropZone';
import { IconBatch } from '../Icons';

export default function BatchUploader({ files, previews, onFiles, onClear }) {
  const addFiles = newFiles => onFiles([...files, ...newFiles].slice(0, 50));
  const remove = idx => { const n = files.filter((_, i) => i !== idx); onFiles(n); };

  return (
    <div>
      <DropZone onFiles={addFiles} accept={{ 'image/*': ['.jpg','.jpeg','.png','.bmp','.tiff','.tif','.webp'] }}
        maxFiles={50} icon={<IconBatch />} text="拖拽多张图片到此处"
        hint={`已选择 ${files.length} 张 · 最多 50 张`} />
      {files.length > 0 && (
        <div className="batch-grid">
          {files.map((f, i) => (
            <div key={i} className="batch-item">
              <img src={previews[i]} alt="" />
              <button className="batch-remove" onClick={() => remove(i)}>✕</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
