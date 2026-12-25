import { useCallback, useEffect, useRef, useState } from 'react';
import {
  UploadCloud,
  ScanSearch,
  Trash2,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Image as ImageIcon,
  Code2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { API_BASE_URL, detectWasteBurning } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/common/PageHeader';
import { ConfidenceBar, RiskBadge } from '../components/common/StatusBadge';
import { formatConfidence, getDetectionLabel } from '../utils/formatters';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

function resolveImageUrl(value) {
  if (!value) return null;
  if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('data:')) {
    return value;
  }
  return `${API_BASE_URL.replace(/\/$/, '')}/${value.replace(/^\//, '')}`;
}

export default function Detection() {
  const { addToast } = useToast();
  const inputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [notes, setNotes] = useState('');

  const [uploadProgress, setUploadProgress] = useState(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [showSchema, setShowSchema] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const validateAndAttachFile = useCallback(
    (incoming) => {
      if (!incoming) return;
      if (!ACCEPTED_TYPES.includes(incoming.type)) {
        addToast({
          title: 'Unsupported file format',
          message: 'Please select a JPG, PNG, or WebP image file.',
          type: 'warning',
        });
        return;
      }
      if (incoming.size > MAX_SIZE_BYTES) {
        addToast({
          title: 'Image exceeds 10 MB limit',
          message: 'Compress or resize the capture before uploading.',
          type: 'warning',
        });
        return;
      }

      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(incoming);
      });
      setFile(incoming);
      setResult(null);
      setApiError(null);
      setUploadProgress(0);
    },
    [addToast]
  );

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer?.files?.[0];
    validateAndAttachFile(droppedFile);
  };

  const handleClear = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setResult(null);
    setApiError(null);
    setUploadProgress(0);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleAnalyze = async () => {
    if (!file) return;

    setLoading(true);
    setResult(null);
    setApiError(null);
    setUploadProgress(0);

    try {
      const response = await detectWasteBurning(
        file,
        { location, latitude, longitude, notes },
        (progressEvent) => {
          if (progressEvent.total) {
            setUploadProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
          }
        }
      );

      setResult(response);
      addToast({
        title: 'Detection request completed',
        message: 'Received inference response from POST /detect.',
        type: 'success',
      });
    } catch (err) {
      setApiError(err);
      addToast({
        title: 'Detection endpoint unavailable',
        message: err.message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const annotatedUrl = resolveImageUrl(
    result?.annotated_image_url || result?.annotated_image || result?.output_image_url
  );
  const originalReturnedUrl = resolveImageUrl(result?.original_image_url) || previewUrl;

  const detectionsList = Array.isArray(result?.detections) ? result.detections : [];
  const headlineConfidence =
    result?.confidence ??
    result?.max_confidence ??
    (detectionsList.length > 0 ? detectionsList[0]?.confidence : null);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inference Interface · POST /detect"
        title="AI Waste Burning Detection"
        description="Upload a field photograph to submit directly to the external YOLO inference API. No predictions are simulated client-side."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 animate-enter">
        {/* Left: Upload & Metadata Form (5 cols) */}
        <section className="flex flex-col rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] lg:col-span-5">
          <div className="border-b border-[#DADAD0] px-5 py-4">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#526B52]">
              Step 01 · Input Frame
            </p>
            <h2 className="mt-0.5 text-[16px] font-semibold text-[#18231F]">
              Image Submission
            </h2>
          </div>

          <div className="flex-1 space-y-5 p-5">
            {/* Drag and drop zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`surface-grid relative flex flex-col items-center justify-center rounded-[2px] border border-dashed px-5 py-8 text-center transition-colors ${
                isDragging
                  ? 'border-[#D97745] bg-[#D97745]/8'
                  : 'border-[#B4B4A4] bg-[#F5F5EF] hover:border-[#18231F]'
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept={ACCEPTED_TYPES.join(',')}
                onChange={(e) => validateAndAttachFile(e.target.files?.[0])}
                className="sr-only"
                aria-label="Upload waste burning image"
              />

              {previewUrl ? (
                <div className="w-full">
                  <div className="overflow-hidden rounded-[2px] border border-[#C5C5B8] bg-[#18231F]">
                    <img
                      src={previewUrl}
                      alt="Selected preview"
                      className="max-h-[260px] w-full object-contain"
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 text-left">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[11.5px] font-medium text-[#18231F]">
                        {file?.name}
                      </p>
                      <p className="font-mono text-[10px] text-[#68766D]">
                        {file ? `${(file.size / 1024).toFixed(1)} KB · ${file.type}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        className="rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-2.5 py-1 font-mono text-[10.5px] text-[#18231F] hover:border-[#18231F]"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={handleClear}
                        className="rounded-[2px] border border-[#B84D43]/40 bg-[#FCFCF8] p-1 text-[#B84D43] hover:bg-[#B84D43]/10"
                        aria-label="Remove image"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex h-11 w-11 items-center justify-center rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] text-[#526B52]">
                    <UploadCloud className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-[13.5px] font-semibold text-[#18231F]">
                    Drop image file here
                  </p>
                  <p className="mt-1 text-[12px] text-[#5B695F]">
                    Accepts JPG, PNG, or WebP up to 10 MB
                  </p>
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="mt-4 rounded-[2px] border border-[#18231F] bg-[#FCFCF8] px-4 py-2 font-mono text-[11px] font-medium text-[#18231F] transition-colors hover:bg-[#18231F] hover:text-[#F5F5EF]"
                  >
                    Browse Image
                  </button>
                </>
              )}
            </div>

            {/* Optional geo metadata */}
            <div className="space-y-3 border-t border-[#DADAD0] pt-4">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#526B52]">
                Optional Capture Metadata
              </p>

              <div>
                <label
                  htmlFor="det-location"
                  className="mb-1 block text-[12px] font-medium text-[#2E3A34]"
                >
                  Location / Landmark
                </label>
                <input
                  id="det-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Yelahanka New Town, Sector A"
                  className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF]/60 px-3 py-2 text-[13px] text-[#18231F] placeholder:text-[#879B86] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="det-lat"
                    className="mb-1 block text-[12px] font-medium text-[#2E3A34]"
                  >
                    Latitude
                  </label>
                  <input
                    id="det-lat"
                    type="number"
                    step="any"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="13.1007"
                    className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF]/60 px-3 py-2 font-mono text-[12.5px] text-[#18231F] placeholder:text-[#879B86] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="det-lng"
                    className="mb-1 block text-[12px] font-medium text-[#2E3A34]"
                  >
                    Longitude
                  </label>
                  <input
                    id="det-lng"
                    type="number"
                    step="any"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="77.5963"
                    className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF]/60 px-3 py-2 font-mono text-[12.5px] text-[#18231F] placeholder:text-[#879B86] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="det-notes"
                  className="mb-1 block text-[12px] font-medium text-[#2E3A34]"
                >
                  Observer Notes
                </label>
                <textarea
                  id="det-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Wind direction, approximate plume scale..."
                  className="w-full resize-none rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF]/60 px-3 py-2 text-[13px] text-[#18231F] placeholder:text-[#879B86] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[#DADAD0] bg-[#F5F5EF]/70 px-5 py-4">
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={!file || loading}
              className="flex w-full items-center justify-center gap-2 rounded-[2px] bg-[#18231F] px-4 py-2.5 text-[13px] font-medium text-[#F5F5EF] transition-colors hover:bg-[#2E4039] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#D97745]" />
                  Analyzing via POST /detect
                  {uploadProgress > 0 && uploadProgress < 100 ? ` (${uploadProgress}%)` : '...'}
                </>
              ) : (
                <>
                  <ScanSearch className="h-4 w-4 text-[#D97745]" />
                  Analyze Image
                </>
              )}
            </button>
            <p className="mt-2 text-center font-mono text-[10px] text-[#68766D]">
              Target endpoint: {API_BASE_URL}/detect
            </p>
          </div>
        </section>

        {/* Right: Real Detection Response & Comparison (7 cols) */}
        <section className="flex flex-col rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DADAD0] px-5 py-4">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#526B52]">
                Step 02 · Backend Response
              </p>
              <h2 className="mt-0.5 text-[16px] font-semibold text-[#18231F]">
                Detection Results
              </h2>
            </div>
            <span className="rounded-[2px] border border-[#DADAD0] bg-[#F5F5EF] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#5B695F]">
              Live Endpoint Only
            </span>
          </div>

          <div className="flex flex-1 flex-col p-5">
            {loading ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-[2px] border border-[#DADAD0] bg-[#F5F5EF]/60 py-20 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-[#D97745]" />
                <p className="mt-4 text-[14px] font-semibold text-[#18231F]">
                  Awaiting YOLO inference response
                </p>
                <p className="mt-1 max-w-sm text-[12.5px] text-[#5B695F]">
                  Streaming image payload to <code className="font-mono">{API_BASE_URL}/detect</code>.
                </p>
              </div>
            ) : apiError ? (
              <div className="rounded-[2px] border border-[#B84D43]/40 border-l-[3px] border-l-[#B84D43] bg-[#F5F5EF] p-5">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B84D43]" />
                  <div>
                    <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#B84D43]">
                      Backend Detection Failed
                    </p>
                    <h3 className="mt-1 text-[15px] font-semibold text-[#18231F]">
                      Unable to retrieve inference from POST /detect
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#3E4B43]">
                      {apiError.message}
                    </p>
                    <p className="mt-3 text-[12px] text-[#5B695F]">
                      This frontend intentionally does not fabricate or simulate AI predictions.
                      Once Member 2 (FastAPI) and Member 3 (YOLO) are running locally, re-click{' '}
                      <strong>Analyze Image</strong>.
                    </p>
                    <button
                      type="button"
                      onClick={handleAnalyze}
                      disabled={!file}
                      className="mt-4 rounded-[2px] bg-[#18231F] px-3.5 py-2 font-mono text-[11px] font-medium text-[#F5F5EF] hover:bg-[#2E4039]"
                    >
                      Retry POST /detect
                    </button>
                  </div>
                </div>
              </div>
            ) : result ? (
              <div className="space-y-5">
                {/* Summary banner */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-[#526B52]/40 border-l-[3px] border-l-[#526B52] bg-[#526B52]/8 p-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 text-[#526B52]" />
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#344A34]">
                        Inference Complete
                      </p>
                      <p className="text-[14px] font-semibold text-[#18231F]">
                        {result.label ||
                          result.prediction ||
                          (result.detected ? 'Open waste burning detected' : 'No burning detected')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {result.risk_level && <RiskBadge level={result.risk_level} />}
                    <ConfidenceBar score={headlineConfidence} />
                  </div>
                </div>

                {/* Original vs Annotated images */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#5B695F]">
                      <ImageIcon className="h-3.5 w-3.5" /> Original Image
                    </p>
                    <div className="overflow-hidden rounded-[2px] border border-[#C5C5B8] bg-[#18231F]">
                      {originalReturnedUrl ? (
                        <img
                          src={originalReturnedUrl}
                          alt="Original submission"
                          className="aspect-[4/3] w-full object-contain"
                        />
                      ) : (
                        <div className="flex aspect-[4/3] items-center justify-center font-mono text-[11px] text-[#879B86]">
                          Not provided
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#D97745]">
                      <ScanSearch className="h-3.5 w-3.5" /> Annotated Output
                    </p>
                    <div className="overflow-hidden rounded-[2px] border border-[#C5C5B8] bg-[#18231F]">
                      {annotatedUrl ? (
                        <img
                          src={annotatedUrl}
                          alt="YOLO annotated output"
                          className="aspect-[4/3] w-full object-contain"
                        />
                      ) : (
                        <div className="flex aspect-[4/3] items-center justify-center px-4 text-center font-mono text-[11px] text-[#879B86]">
                          Backend did not return an annotated image URL
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bounding box / detections breakdown */}
                {detectionsList.length > 0 && (
                  <div>
                    <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#526B52]">
                      Returned Detections ({detectionsList.length})
                    </p>
                    <div className="overflow-x-auto rounded-[2px] border border-[#DADAD0]">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="border-b border-[#DADAD0] bg-[#F5F5EF] font-mono text-[10px] uppercase tracking-[0.06em] text-[#5B695F]">
                          <tr>
                            <th className="px-4 py-2">Class</th>
                            <th className="px-4 py-2">Confidence</th>
                            <th className="px-4 py-2">Bounding Box</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E5DC]">
                          {detectionsList.map((det, idx) => (
                            <tr key={idx}>
                              <td className="px-4 py-2.5 font-medium text-[#18231F]">
                                {getDetectionLabel(det.class || det.label || 'detection')}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[12px]">
                                {formatConfidence(det.confidence)}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[11px] text-[#5B695F]">
                                {det.bbox ? JSON.stringify(det.bbox) : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="surface-grid flex flex-1 flex-col items-center justify-center rounded-[2px] border border-[#DADAD0] bg-[#F5F5EF]/50 px-6 py-20 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] text-[#879B86]">
                  <ScanSearch className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-[15px] font-semibold text-[#18231F]">
                  Ready for inference submission
                </h3>
                <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-[#5B695F]">
                  Select an image on the left and trigger <strong>Analyze Image</strong> to send a{' '}
                  <code className="font-mono text-[11.5px] text-[#18231F]">multipart/form-data</code>{' '}
                  request to <code className="font-mono text-[11.5px] text-[#18231F]">POST /detect</code>.
                  Confidence scores, labels, and annotated output frames will appear here directly
                  from the backend.
                </p>
              </div>
            )}

            {/* Collapsible integration contract reference for team members */}
            <div className="mt-5 rounded-[2px] border border-[#DADAD0] bg-[#F5F5EF]/60">
              <button
                type="button"
                onClick={() => setShowSchema((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left font-mono text-[10.5px] font-medium text-[#3E4B43] hover:text-[#18231F]"
              >
                <span className="inline-flex items-center gap-2">
                  <Code2 className="h-3.5 w-3.5 text-[#526B52]" />
                  Expected API Response Contract (Member 2 / Member 3 Integration)
                </span>
                {showSchema ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
              {showSchema && (
                <pre className="overflow-x-auto border-t border-[#DADAD0] bg-[#18231F] p-4 font-mono text-[11px] leading-relaxed text-[#D8E2D7]">
{`POST /detect  (Content-Type: multipart/form-data, field: "file")

Expected JSON response:
{
  "detected": true,
  "label": "waste_pile_burning",
  "confidence": 0.914,
  "risk_level": "high",
  "original_image_url": "/media/uploads/sample.jpg",
  "annotated_image_url": "/media/outputs/sample_annotated.jpg",
  "detections": [
    { "class": "open_fire", "confidence": 0.914, "bbox": [120, 84, 340, 290] }
  ]
}`}
                </pre>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
