import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useRef, useState } from 'react';

const COLORS = ['#1d4ed8', '#111827', '#b45309', '#15803d', '#b91c1c'];

function drawStrokes(canvas, strokes) {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext('2d');
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  strokes.forEach((stroke) => {
    if (!stroke.points?.length) return;
    context.save();
    const erasing = stroke.tool === 'eraser';
    context.globalCompositeOperation = erasing ? 'destination-out' : 'source-over';
    context.strokeStyle = stroke.color || '#1d4ed8';
    context.fillStyle = stroke.color || '#1d4ed8';
    context.lineWidth = erasing ? 18 : 2.5;
    const point = (item) => [item.x * width, item.y * height];
    if (stroke.points.length === 1) {
      const [x, y] = point(stroke.points[0]);
      context.beginPath();
      context.arc(x, y, context.lineWidth / 2, 0, Math.PI * 2);
      context.fill();
    } else {
      context.beginPath();
      stroke.points.forEach((item, index) => {
        const [x, y] = point(item);
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.stroke();
    }
    context.restore();
  });
}

export function Scratchpad({ page, disabled, status, onChange, onCommit, onRetry }) {
  const [mode, setMode] = useState('notes');
  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState(COLORS[0]);
  const canvasRef = useRef(null);
  const drawing = useRef(null);
  const notes = page?.notes || '';
  const strokes = page?.strokes || [];
  const liveStrokes = useRef(strokes);
  liveStrokes.current = drawing.current ? liveStrokes.current : strokes;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const paint = () => drawStrokes(canvas, strokes);
    paint();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(paint);
    observer?.observe(canvas);
    return () => observer?.disconnect();
  }, [strokes, mode]);

  function emit(next) {
    onChange({ notes, strokes, ...next });
  }

  function locate(event) {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / Math.max(rect.width, 1)));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / Math.max(rect.height, 1)));
    return { x: Math.round(x * 10000) / 10000, y: Math.round(y * 10000) / 10000 };
  }

  function pointerDown(event) {
    if (disabled) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const stroke = { tool: tool === 'eraser' ? 'eraser' : 'pen', color, points: [locate(event)] };
    drawing.current = stroke;
    const next = [...liveStrokes.current, stroke];
    liveStrokes.current = next;
    emit({ strokes: next });
  }

  function pointerMove(event) {
    if (!drawing.current) return;
    const stroke = { ...drawing.current, points: [...drawing.current.points, locate(event)] };
    drawing.current = stroke;
    const next = liveStrokes.current.slice();
    next[next.length - 1] = stroke;
    liveStrokes.current = next;
    emit({ strokes: next });
  }

  function pointerUp() {
    if (!drawing.current) return;
    drawing.current = null;
    onCommit?.();
  }

  const statusText = status === 'saving' ? 'Saving notes…'
    : status === 'saved' ? 'Notes saved'
      : status === 'pending' ? 'Unsaved notes'
        : status === 'error' ? 'Notes could not be saved'
          : 'Private workspace for this question. Not graded.';

  return (
    <section className="card student-scratch" aria-label="Private scratchpad">
      <div className="student-scratch-head">
        <div>
          <h2>Scratchpad</h2>
          <p className="note">Work out ideas here. Only you can see this.</p>
        </div>
        <div className="student-scratch-modes" role="group" aria-label="Scratchpad mode">
          <button type="button" className={mode === 'notes' ? 'on' : ''} aria-pressed={mode === 'notes'} onClick={() => setMode('notes')}>
            <Icon name="notes" className="i" aria-hidden="true" />Notes
          </button>
          <button type="button" className={mode === 'draw' ? 'on' : ''} aria-pressed={mode === 'draw'} onClick={() => setMode('draw')}>
            <Icon name="draw" className="i" aria-hidden="true" />Draw
          </button>
        </div>
      </div>

      {mode === 'notes' ? (
        <textarea
          aria-label="Private notes for this question"
          rows="7"
          maxLength="20000"
          disabled={disabled}
          value={notes}
          placeholder="Jot steps, formulas, or reminders for this question."
          onChange={(event) => emit({ notes: event.target.value })}
          onBlur={() => onCommit?.()}
        />
      ) : (
        <div className="student-draw">
          <div className="student-draw-tools">
            <div role="group" aria-label="Pencil color">
              {COLORS.map((swatch) => (
                <button
                  type="button"
                  key={swatch}
                  className={`student-swatch${color === swatch && tool === 'pen' ? ' is-selected' : ''}`}
                  style={{ background: swatch }}
                  aria-label={`Pencil color ${swatch}`}
                  aria-pressed={color === swatch && tool === 'pen'}
                  onClick={() => { setColor(swatch); setTool('pen'); }}
                />
              ))}
            </div>
            <button type="button" className={tool === 'eraser' ? 'on' : ''} aria-pressed={tool === 'eraser'} onClick={() => setTool('eraser')}>
              <Icon name="eraser" className="i" aria-hidden="true" />Eraser
            </button>
            <button type="button" onClick={() => { emit({ strokes: [] }); onCommit?.(); }} disabled={disabled || !strokes.length}>Clear</button>
          </div>
          <canvas
            ref={canvasRef}
            aria-label="Drawing canvas"
            className={disabled ? 'is-locked' : ''}
            onPointerDown={pointerDown}
            onPointerMove={pointerMove}
            onPointerUp={pointerUp}
            onPointerCancel={pointerUp}
          />
        </div>
      )}

      <p className="note student-scratch-status" role="status">
        {statusText}
        {status === 'error' && <> <button type="button" className="l" onClick={onRetry}>Retry</button></>}
      </p>
    </section>
  );
}
