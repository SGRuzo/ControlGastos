import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useExpenses } from '../context/ExpenseContext';
import { ReceiptPreprocessor } from '../services/receiptPreprocessor';
import { OcrService } from '../services/ocrService';
import { ReceiptParser } from '../services/receiptParser';
import {
  Camera,
  Upload,
  FileText,
  X,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Globe
} from 'lucide-react';

interface TicketScannerModalProps {
  isOpen: boolean;
  initialFile?: File | null;
  onClearInitialFile?: () => void;
  onClose: () => void;
}

export const TicketScannerModal: React.FC<TicketScannerModalProps> = ({
  isOpen,
  initialFile,
  onClearInitialFile,
  onClose,
}) => {
  const {
    metadata,
    suggestCategoryForConcept,
    setPendingScannedReceipt,
    setCurrentView,
  } = useExpenses();

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Estado de cámara
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Último preprocesado en caso de que el OCR falle y el usuario quiera revisar manualmente
  const [lastPreprocessed, setLastPreprocessed] = useState<{
    originalDataUrl: string;
    preprocessedDataUrl: string;
    fileName: string;
    mimeType: string;
  } | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setErrorMessage(null);
      setIsProcessing(false);
      setProgressPercent(0);
      setStatusText('');
      setLastPreprocessed(null);
    }
  }, [isOpen, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const runProcessingPipeline = useCallback(async (source: File | Blob, fileName: string, mimeType: string) => {
    setErrorMessage(null);
    setIsProcessing(true);
    setProgressPercent(5);
    setStatusText('Optimizando imagen (escala de grises y contraste)...');

    try {
      const preprocessed =
        source instanceof File
          ? await ReceiptPreprocessor.processFile(source)
          : await ReceiptPreprocessor.processImageBlob(source, fileName, mimeType);

      setLastPreprocessed({
        originalDataUrl: preprocessed.originalDataUrl,
        preprocessedDataUrl: preprocessed.preprocessedDataUrl,
        fileName: preprocessed.fileName,
        mimeType: preprocessed.mimeType,
      });

      const parsed = await OcrService.processReceipt(preprocessed, {
        isLocalFirst: metadata.isLocalFirst,
        externalOcr: metadata.externalOcr,
        historySuggester: suggestCategoryForConcept,
        onProgress: (pct, text) => {
          setProgressPercent(pct);
          setStatusText(text);
        },
      });

      setPendingScannedReceipt({
        id: `scan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        originalDataUrl: preprocessed.originalDataUrl,
        preprocessedDataUrl: preprocessed.preprocessedDataUrl,
        fileName: preprocessed.fileName,
        mimeType: preprocessed.mimeType,
        parsed,
      });

      setCurrentView('details');
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo leer este archivo en este intento. Tus datos actuales siguen intactos.';
      setErrorMessage(msg);
    } finally {
      setIsProcessing(false);
    }
  }, [metadata.isLocalFirst, metadata.externalOcr, suggestCategoryForConcept, setPendingScannedReceipt, setCurrentView, onClose]);

  // Procesar archivo recibido por arrastrar y soltar global
  useEffect(() => {
    if (isOpen && initialFile) {
      const fileToProcess = initialFile;
      onClearInitialFile?.();
      if (!ReceiptPreprocessor.isSupportedFile(fileToProcess)) {
        setErrorMessage(
          'Este formato de archivo no es compatible con el escáner. Tus datos actuales siguen intactos. Usa imágenes JPG, PNG, WEBP o documentos PDF.'
        );
        return;
      }
      void runProcessingPipeline(fileToProcess, fileToProcess.name, fileToProcess.type);
    }
  }, [isOpen, initialFile, onClearInitialFile, runProcessingPipeline]);

  if (!isOpen) return null;

  const handleFileSelected = (file: File | undefined) => {
    if (!file) return;
    if (!ReceiptPreprocessor.isSupportedFile(file)) {
      setErrorMessage(
        'Formato no admitido. Tus datos actuales siguen intactos. Selecciona una imagen JPG, PNG, WEBP o un archivo PDF.'
      );
      return;
    }
    void runProcessingPipeline(file, file.name, file.type);
  };

  const handleStartCamera = async () => {
    setErrorMessage(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMessage(
        'Tu equipo o navegador no permite acceder a la cámara en este entorno. Puedes subir la foto del ticket directamente desde el explorador de archivos.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setErrorMessage(
        'No se ha podido activar la cámara (permiso denegado o cámara no conectada). Tus datos actuales siguen intactos. Puedes arrastrar o seleccionar una imagen del equipo.'
      );
    }
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    stopCamera();

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setErrorMessage('No se pudo capturar la imagen desde la cámara. Inténtalo de nuevo.');
          return;
        }
        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
        void runProcessingPipeline(blob, `ticket_camara_${stamp}.jpg`, 'image/jpeg');
      },
      'image/jpeg',
      0.92
    );
  };

  const handleOpenManualWithImage = () => {
    if (!lastPreprocessed) return;
    const emptyParsed = ReceiptParser.parse('', 'local-tesseract', 0, suggestCategoryForConcept);
    setPendingScannedReceipt({
      id: `scan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      originalDataUrl: lastPreprocessed.originalDataUrl,
      preprocessedDataUrl: lastPreprocessed.preprocessedDataUrl,
      fileName: lastPreprocessed.fileName,
      mimeType: lastPreprocessed.mimeType,
      parsed: emptyParsed,
    });
    setCurrentView('details');
    onClose();
  };

  const usingExternalProvider = !metadata.isLocalFirst && metadata.externalOcr?.enabled && Boolean(metadata.externalOcr?.endpointUrl);

  return (
    <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50 select-none">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-xl w-full p-6 text-slate-800">
        {/* Cabecera */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2.5">
            <FileText className="w-5 h-5 text-blue-600" />
            <div>
              <h3 className="font-semibold text-slate-900 text-sm">Escanear Ticket o Factura</h3>
              <p className="text-[11px] text-slate-500">
                Reconocimiento óptico y extracción automática de conceptos e IVA
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            disabled={isProcessing}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-md disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Indicador discreto de motor activo */}
        <div className="mt-4 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between text-[11px]">
          <div className="flex items-center space-x-2">
            {usingExternalProvider ? (
              <>
                <Globe className="w-3.5 h-3.5 text-blue-600" />
                <span className="text-slate-700 font-medium">
                  Motor activo: Proveedor externo configurable (con respaldo local)
                </span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-slate-700 font-medium">
                  Motor activo: OCR Local (Tesseract sin conexión)
                </span>
              </>
            )}
          </div>
          <span className="text-slate-400">JPG, PNG, WEBP, PDF</span>
        </div>

        {/* Mensaje de error comprensible */}
        {errorMessage && (
          <div className="mt-4 p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs space-y-2">
            <div className="flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{errorMessage}</p>
            </div>
            {lastPreprocessed && (
              <div className="pl-6">
                <button
                  onClick={handleOpenManualWithImage}
                  className="px-3 py-1 bg-white border border-amber-300 hover:bg-amber-100 rounded text-xs font-medium text-amber-900 transition-colors"
                >
                  Continuar a Vista Interfaz con la imagen adjunta
                </button>
              </div>
            )}
          </div>
        )}

        {/* Contenido principal */}
        <div className="py-5">
          {isProcessing ? (
            <div className="py-10 px-4 text-center space-y-4">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto" />
              <div className="space-y-1.5 max-w-sm mx-auto">
                <p className="text-xs font-medium text-slate-800">{statusText}</p>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
                  <div
                    className="bg-blue-600 h-full transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-400 font-mono">{progressPercent}%</p>
              </div>
            </div>
          ) : cameraActive ? (
            <div className="space-y-3">
              <div className="relative rounded-lg overflow-hidden bg-slate-900 border border-slate-300 aspect-video flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-3 py-1.5 border border-slate-300 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar cámara
                </button>
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-medium flex items-center space-x-1.5 shadow-xs"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Capturar foto del ticket</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  handleFileSelected(dropped);
                }}
                className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-blue-600 bg-blue-50/60'
                    : 'border-slate-300 hover:border-blue-500 bg-slate-50/50 hover:bg-blue-50/20'
                }`}
              >
                <Upload className="w-8 h-8 text-slate-400 mb-2" />
                <span className="text-xs font-semibold text-slate-800">
                  Arrastra un ticket aquí o haz clic para seleccionarlo
                </span>
                <span className="text-[11px] text-slate-500 mt-1">
                  Admite fotografías JPG, PNG, WEBP y facturas PDF
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf"
                  onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  className="hidden"
                />
              </label>

              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={handleStartCamera}
                  className="flex items-center space-x-2 px-4 py-2 border border-slate-300 hover:bg-slate-50 rounded-md text-xs font-medium text-slate-700 transition-colors"
                >
                  <Camera className="w-4 h-4 text-slate-500" />
                  <span>Capturar fotografía desde la cámara del dispositivo</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
