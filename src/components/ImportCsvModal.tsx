import React, { useState } from 'react';
import { useExpenses } from '../context/ExpenseContext';
import { ExportImportService } from '../services/exportImportService';
import type { CsvMappingConfig, Expense } from '../types/expense';
import { Upload, AlertCircle, FileSpreadsheet, X } from 'lucide-react';

interface ImportCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ImportCsvModal: React.FC<ImportCsvModalProps> = ({ isOpen, onClose }) => {
  const { activeSheetId, activeSheet, batchAddExpenses, setNotification } = useExpenses();

  const [headers, setHeaders] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sourceDescription, setSourceDescription] = useState('');
  const [isReadingFile, setIsReadingFile] = useState(false);

  // Mapeo inicial de columnas
  const [mapping, setMapping] = useState<CsvMappingConfig>({
    dateCol: '',
    conceptCol: '',
    categoryCol: '',
    amountCol: '',
    dateFormat: 'YYYY-MM-DD',
    decimalSeparator: ',',
    notesCol: '',
    tagsCol: '',
    invoiceRefCol: '',
    merchantCol: '',
    dueDateCol: '',
    hasReceiptCol: '',
  });

  const [step, setStep] = useState<'upload' | 'mapping' | 'confirm'>('upload');
  const [processedExpenses, setProcessedExpenses] = useState<Expense[]>([]);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsReadingFile(true);
    setErrorMessage(null);
    try {
      const { headers: parsedHeaders, rows, worksheetName } =
        await ExportImportService.parseSpreadsheetFile(file);

      if (parsedHeaders.length === 0 || rows.length === 0) {
        setErrorMessage('El archivo seleccionado no contiene una hoja con encabezados y filas de datos legibles. Tus datos actuales siguen intactos.');
        return;
      }

      setHeaders(parsedHeaders);
      setPreviewRows(rows);
      setSourceDescription(
        worksheetName
          ? `${file.name} · hoja "${worksheetName}"`
          : file.name
      );

      const findCol = (terms: string[]) =>
        parsedHeaders.find(h => terms.some(t => h.toLowerCase().includes(t))) || parsedHeaders[0] || '';

      setMapping({
        dateCol: findCol(['fecha', 'date', 'dia']),
        conceptCol: findCol(['concepto', 'descripcion', 'concept', 'detalle']),
        categoryCol: findCol(['categoria', 'categoría', 'category', 'tipo']),
        amountCol: findCol(['importe', 'cantidad', 'monto', 'amount', 'total']),
        dateFormat: 'YYYY-MM-DD',
        decimalSeparator: ',',
        notesCol: '',
        tagsCol: '',
        invoiceRefCol: '',
        merchantCol: '',
        dueDateCol: '',
        hasReceiptCol: '',
      });
      setStep('mapping');
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? `${error.message} Tus datos actuales siguen intactos.`
          : 'No ha sido posible leer este archivo. Tus datos actuales siguen intactos.'
      );
    } finally {
      setIsReadingFile(false);
      e.target.value = '';
    }
  };

  const handleProcessMapping = () => {
    if (!mapping.conceptCol || !mapping.amountCol) {
      setErrorMessage('Por favor, indica al menos las columnas de Concepto e Importe para poder importar los gastos.');
      return;
    }

    const { expenses } = ExportImportService.convertCsvRowsToExpenses(
      previewRows,
      headers,
      mapping,
      activeSheetId
    );

    if (expenses.length === 0) {
      setErrorMessage('No se han detectado filas con importes válidos con la configuración actual. Modifica el separador decimal o las columnas asignadas.');
      return;
    }

    setProcessedExpenses(expenses);
    setErrorMessage(null);
    setSourceDescription('');
    setStep('confirm');
  };

  const handleConfirmImport = () => {
    batchAddExpenses(processedExpenses, `importación de ${processedExpenses.length} apuntes`);
    setNotification({
      message: `Se han importado con éxito ${processedExpenses.length} registros en la página "${activeSheet?.name}".`,
      type: 'success'
    });
    handleResetAndClose();
  };

  const handleResetAndClose = () => {
    setHeaders([]);
    setPreviewRows([]);
    setErrorMessage(null);
    setStep('upload');
    setProcessedExpenses([]);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 select-none">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-xl w-full p-6 text-slate-800">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2">
            <FileSpreadsheet className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-slate-900 text-sm">Importar hoja de cálculo</h3>
          </div>
          <button
            onClick={handleResetAndClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMessage && (
          <div className="mt-4 p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">{errorMessage}</div>
          </div>
        )}

        {/* Paso 1: Selección de archivo */}
        {step === 'upload' && (
          <div className="py-8 text-center">
            <label className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition-colors bg-slate-50/50 hover:bg-blue-50/20">
              <Upload className="w-8 h-8 text-slate-400 mb-2" />
              <span className="text-xs font-semibold text-slate-700">
                {isReadingFile ? 'Leyendo archivo…' : 'Seleccionar hoja de cálculo desde tu equipo'}
              </span>
              <span className="text-[11px] text-slate-400 mt-1">
                CSV, TSV, Excel (.xlsx, .xls, .xlsm, .xlsb) y OpenDocument (.ods)
              </span>
              <input
                type="file"
                accept=".csv,.tsv,.xlsx,.xls,.xlsm,.xlsb,.ods,.fods,.ots,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={handleFileUpload}
                disabled={isReadingFile}
                className="hidden"
              />
            </label>
          </div>
        )}

        {/* Paso 2: Mapeo de columnas */}
        {step === 'mapping' && (
          <div className="py-4 space-y-4 text-xs">
            <p className="text-slate-600 text-[11px]">
              Se han detectado {previewRows.length} filas en {sourceDescription}. Asocia cada campo con las columnas correspondientes:
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Columna de Fecha</label>
                <select
                  value={mapping.dateCol}
                  onChange={(e) => setMapping(prev => ({ ...prev, dateCol: e.target.value }))}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800"
                >
                  <option value="">(Ignorar fecha)</option>
                  {headers.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Formato de fecha</label>
                <select
                  value={mapping.dateFormat}
                  onChange={(e) => setMapping(prev => ({ ...prev, dateFormat: e.target.value as any }))}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800"
                >
                  <option value="YYYY-MM-DD">Año-Mes-Día (2026-11-30)</option>
                  <option value="DD/MM/YYYY">Día/Mes/Año (30/11/2026)</option>
                  <option value="MM/DD/YYYY">Mes/Día/Año (11/30/2026)</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Columna de Concepto *</label>
                <select
                  value={mapping.conceptCol}
                  onChange={(e) => setMapping(prev => ({ ...prev, conceptCol: e.target.value }))}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800"
                >
                  {headers.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Columna de Categoría</label>
                <select
                  value={mapping.categoryCol}
                  onChange={(e) => setMapping(prev => ({ ...prev, categoryCol: e.target.value }))}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800"
                >
                  <option value="">(Asignar 'General')</option>
                  {headers.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Columna de Importe *</label>
                <select
                  value={mapping.amountCol}
                  onChange={(e) => setMapping(prev => ({ ...prev, amountCol: e.target.value }))}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800"
                >
                  {headers.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Separador decimal</label>
                <select
                  value={mapping.decimalSeparator}
                  onChange={(e) => setMapping(prev => ({ ...prev, decimalSeparator: e.target.value as ',' | '.' }))}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800"
                >
                  <option value=",">Coma (ejemplo: 25,50 €)</option>
                  <option value=".">Punto (ejemplo: 25.50 €)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {([
                ['notesCol', 'Columna de Notas'],
                ['tagsCol', 'Columna de Etiquetas'],
                ['invoiceRefCol', 'Columna de Nº Factura'],
                ['merchantCol', 'Columna de Comercio'],
                ['dueDateCol', 'Columna de Fecha límite'],
                ['hasReceiptCol', 'Columna de Ticket físico'],
              ] as const).map(([field, label]) => (
                <div key={field}>
                  <label className="block font-medium text-slate-700 mb-1">{label}</label>
                  <select
                    value={mapping[field] || ''}
                    onChange={(e) => setMapping((previous) => ({ ...previous, [field]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800"
                  >
                    <option value="">(No usar)</option>
                    {headers.map((header) => <option key={header} value={header}>{header}</option>)}
                  </select>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-between">
              <button
                onClick={() => setStep('upload')}
                className="px-3 py-1.5 border border-slate-300 rounded text-slate-600 hover:bg-slate-50"
              >
                Elegir otro archivo
              </button>
              <button
                onClick={handleProcessMapping}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium"
              >
                Previsualizar registros
              </button>
            </div>
          </div>
        )}

        {/* Paso 3: Confirmación y previsualización */}
        {step === 'confirm' && (
          <div className="py-4 space-y-4 text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="flex justify-between font-medium text-slate-700">
                <span>Registros listos para importar:</span>
                <span className="font-semibold text-slate-900">{processedExpenses.length} apuntes</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Se incorporarán a la página: <strong className="text-slate-800">{activeSheet?.name}</strong>. Podrás revertir la operación con el botón Deshacer si lo precisas.
              </p>
            </div>

            <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-md">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-100 text-slate-600 sticky top-0">
                  <tr>
                    <th className="p-2">Fecha</th>
                    <th className="p-2">Concepto</th>
                    <th className="p-2">Categoría</th>
                    <th className="p-2 text-right">Importe (€)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {processedExpenses.slice(0, 8).map((exp, i) => (
                    <tr key={i}>
                      <td className="p-2 text-slate-500 font-mono">{exp.date}</td>
                      <td className="p-2 font-medium text-slate-800 truncate max-w-[150px]">{exp.concept}</td>
                      <td className="p-2 text-slate-600">{exp.category}</td>
                      <td className="p-2 text-right font-mono font-medium">{(exp.amountCents / 100).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-between">
              <button
                onClick={() => setStep('mapping')}
                className="px-3 py-1.5 border border-slate-300 rounded text-slate-600 hover:bg-slate-50"
              >
                Modificar columnas
              </button>
              <button
                onClick={handleConfirmImport}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium shadow-xs"
              >
                Confirmar e Importar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
