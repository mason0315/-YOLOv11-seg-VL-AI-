import React, { useState, useEffect, useRef, useCallback } from 'react';
import { marked } from 'marked';
import './TypewriterMessage.css';

export default function TypewriterMessage({ text = '', speed = 2, onComplete, markdown = false }) {
  const [isTyping, setIsTyping] = useState(false);
  const [displayedLength, setDisplayedLength] = useState(0);
  const indexRef = useRef(0);
  const frameRef = useRef(null);
  const lastParseTimeRef = useRef(0);
  const cachedHtmlRef = useRef('');

  useEffect(() => {
    indexRef.current = 0;
    setDisplayedLength(0);
    setIsTyping(true);
    cachedHtmlRef.current = '';
    lastParseTimeRef.current = 0;
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current); };
  }, [text]);

  useEffect(() => {
    if (!isTyping) return;
    const totalLength = text.length;
    const tick = () => {
      if (indexRef.current >= totalLength) {
        setIsTyping(false);
        setDisplayedLength(totalLength);
        onComplete?.();
        return;
      }
      indexRef.current = Math.min(indexRef.current + speed, totalLength);
      setDisplayedLength(indexRef.current);
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current); };
  }, [isTyping, text, speed, onComplete]);

  const handleClick = useCallback(() => {
    if (!isTyping) return;
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    indexRef.current = text.length;
    setDisplayedLength(text.length);
    setIsTyping(false);
    onComplete?.();
  }, [isTyping, text, onComplete]);

  const displayedText = text.slice(0, displayedLength);
  let content;
  if (markdown) {
    const now = performance.now();
    if (!isTyping || now - lastParseTimeRef.current >= 50) {
      lastParseTimeRef.current = now;
      cachedHtmlRef.current = marked.parse(displayedText, { breaks: true });
    }
    content = <span className="tw-content" dangerouslySetInnerHTML={{ __html: cachedHtmlRef.current }} />;
  } else {
    content = <span className="tw-content">{displayedText}</span>;
  }

  return (
    <div className="tw-container" onClick={handleClick}>
      {content}
      {isTyping && <span className="tw-cursor">▎</span>}
    </div>
  );
}
