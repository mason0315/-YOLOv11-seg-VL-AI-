import React from 'react';
import { IconExport } from '../Icons';

export default function ExportButton({ results, annotatedImageBase64 }) {
  const dl = (blob, name) => {
    const u = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u);
  };
  const exportJSON = () => dl(new Blob([JSON.stringify(results, null, 2)], { type: 'application/json' }), `detection_${Date.now()}.json`);
  const exportCSV = () => {
    const d = results?.detections || [];
    if (!d.length) return;
    const rows = d.map(r => `${r.class_id},${r.class_name},${r.confidence},${r.bbox.x1},${r.bbox.y1},${r.bbox.x2},${r.bbox.y2}`).join('\n');
    dl(new Blob(['class_id,class_name,confidence,x1,y1,x2,y2\n' + rows], { type: 'text/csv' }), `detection_${Date.now()}.csv`);
  };
  const exportImg = () => { if (annotatedImageBase64) { const a = document.createElement('a'); a.href = annotatedImageBase64; a.download = `annotated_${Date.now()}.jpg`; a.click(); } };

  return (
    <div className="export-row">
      <button className="btn-export" onClick={exportJSON}><IconExport /> 导出 JSON</button>
      <button className="btn-export" onClick={exportCSV}><IconExport /> 导出 CSV</button>
      {annotatedImageBase64 && <button className="btn-export" onClick={exportImg}><IconExport /> 下载标注图</button>}
    </div>
  );
}
