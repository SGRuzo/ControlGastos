import React, { useState } from 'react';
import { useExpenses } from '../context/ExpenseContext';
import { ExportImportService } from '../services/exportImportService';
import { StorageService } from '../services/storageService';
import type { ExternalOcrConfig } from '../types/expense';
import { 
  Database, 
  Download, 
  Upload, 
  RotateCcw, 
  LayoutList, 
  Layers, 
  Plus, 
  ShieldCheck, 
  Info,
  CheckCircle2,
  AlertTriangle,
  X,
  ScanLine,
  Clock
} from 'lucide-react';

interface NavbarProps {
  onOpenImportModal: () => void;
  onOpenNewExpenseModal: () => void;
  onOpenTicketScanner: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenImportModal, onOpenNewExpenseModal, onOpenTicketScanner }) => {
  const {
    currentView,
    setCurrentView,
    metadata,
    toggleLocalFirst,
    undoAction,
    undoLastAction,
    notification,
    setNotification,
    sheets,
    expenses,
    activeSheet,
    saveExternalOcrConfig,
  } = useExpenses();

  const [showLocalFirstModal, setShowLocalFirstModal] = useState(false);

  const handleExportCsv = () => {
    ExportImportService.exportToCsv(expenses, activeSheet?.name);
    const nowIso = new Date().toISOString();
    StorageService.setLastBackupDate(nowIso);
    setNotification({
      message: `Archivo CSV exportado con éxito (${expenses.length} registros incluidos).`,
      type: 'success'
    });
  };

  const handleExportJsonBackup = () => {
    ExportImportService.exportBackupJson(sheets, expenses);
    const nowIso = new Date().toISOString();
    StorageService.setLastBackupDate(nowIso);
    setNotification({
      message: 'Copia de seguridad completa (JSON) descargada con éxito.',
      type: 'success'
    });
  };

  const handleSaveExternalOcr = (config: ExternalOcrConfig) => {
    if (config.enabled && !config.endpointUrl) {
      setNotification({ message: 'Indica la URL del proveedor antes de activarlo.', type: 'warning' });
      return;
    }
    saveExternalOcrConfig(config);
  };

  return (
    <>
      <header className="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between select-none shadow-xs sticky top-0 z-20">
        {/* Izquierda: Logotipo y selector de vista */}
        <div className="flex items-center space-x-6">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-semibold text-sm tracking-wider">
              CG
            </div>
            <div>
              <h1 className="text-sm font-semibold text-slate-900 leading-tight">Control de Gastos</h1>
              <p className="text-[11px] text-slate-500 font-normal">Gestión financiera local</p>
            </div>
          </div>

          {/* Selector de doble vista */}
          <div className="bg-slate-100 p-0.5 rounded-lg flex items-center border border-slate-200/70">
            <button
              onClick={() => setCurrentView('table')}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                currentView === 'table'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Ver tabla de cálculo con soporte de páginas (Atajo: Alt+1)"
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>Vista Tabla</span>
            </button>

            <button
              onClick={() => setCurrentView('details')}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                currentView === 'details'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Ver ficha de gestión visual de gastos (Atajo: Alt+2)"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Vista Interfaz</span>
            </button>
            <button
  onClick={() => setCurrentView('upcoming')}
  className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
    currentView === 'upcoming'
      ? 'bg-white text-slate-900 shadow-xs'
      : 'text-slate-600 hover:text-slate-900'
  }`}
  title="Calendario de vencimientos (Alt+3)"
>
  <Clock className="w-3.5 h-3.5" />
  <span>Vencimientos</span>
</button>
          </div>
        </div>

        {/* Derecha: Acciones principales y botón Modo Local-First */}
        <div className="flex items-center space-x-3">
          {undoAction && (
            <button
              onClick={undoLastAction}
              className="flex items-center space-x-1.5 bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors"
              title="Revertir el último cambio realizado"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Deshacer {undoAction.type === 'delete' ? 'eliminación' : 'cambio'}</span>
            </button>
          )}

          <button
            onClick={onOpenNewExpenseModal}
            className="flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white px-3 py-1.5 rounded-md text-xs font-medium shadow-xs transition-colors"
            title="Añadir un nuevo apunte de gasto (Atajo: N)"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Gasto</span>
          </button>

          <button
            onClick={onOpenTicketScanner}
            className="flex items-center space-x-1.5 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            title="Escanear un ticket o factura con OCR"
          >
            <ScanLine className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Escanear ticket</span>
          </button>

          <div className="h-4 w-px bg-slate-200 mx-1" />

          {/* Menú de respaldo / importación rápida */}
          <div className="flex items-center space-x-1">
            <button
              onClick={onOpenImportModal}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md text-xs flex items-center space-x-1 transition-colors"
              title="Importar archivo CSV, Excel u OpenDocument"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Importar hoja</span>
            </button>

            <button
              onClick={handleExportCsv}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md text-xs flex items-center space-x-1 transition-colors"
              title="Exportar la lista actual en formato CSV para hojas de cálculo"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exportar CSV</span>
            </button>
          </div>

          <div className="h-4 w-px bg-slate-200 mx-1" />

          {/* Botón de Modo Local-First */}
          <button
            onClick={() => setShowLocalFirstModal(true)}
            className={`flex items-center space-x-2 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
              metadata.isLocalFirst
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
            title="Configuración y estado de almacenamiento autónomo local"
          >
            <div className={`w-2 h-2 rounded-full ${metadata.isLocalFirst ? 'bg-emerald-600 animate-pulse' : 'bg-slate-400'}`} />
            <span>Modo Local-First: {metadata.isLocalFirst ? 'Activo' : 'Inactivo'}</span>
          </button>
        </div>
      </header>

      {/* Banner de notificación no alarmista */}
      {notification && (
        <div className={`px-4 py-2 border-b text-xs flex items-center justify-between transition-all ${
          notification.type === 'success' ? 'bg-emerald-50 border-emerald-100 text-emerald-800' :
          notification.type === 'warning' ? 'bg-amber-50 border-amber-100 text-amber-800' :
          'bg-blue-50 border-blue-100 text-blue-800'
        }`}>
          <div className="flex items-center space-x-2">
            {notification.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
            {notification.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />}
            {notification.type === 'info' && <Info className="w-4 h-4 text-blue-600 shrink-0" />}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-400 hover:text-slate-700 p-0.5 rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Modal interactivo de gestión Local-First */}
      {showLocalFirstModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 text-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="font-semibold text-slate-900 text-base">Gestión del Modo Local-First</h3>
              </div>
              <button
                onClick={() => setShowLocalFirstModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-4 text-xs leading-relaxed text-slate-600">
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-medium text-slate-700">Estado de funcionamiento:</span>
                  <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                    metadata.isLocalFirst ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {metadata.isLocalFirst ? '100% Autónomo y Local' : 'Pausado'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-medium text-slate-700">Ubicación física:</span>
                  <span className="text-slate-500 font-mono text-[11px]">{metadata.storagePath}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-medium text-slate-700">Total de registros protegidos:</span>
                  <span className="font-semibold text-slate-800">{expenses.length} registros</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-medium text-slate-700">Última copia de seguridad:</span>
                  <span className="text-slate-600">
                    {metadata.lastBackupDate
                      ? new Date(metadata.lastBackupDate).toLocaleString('es-ES')
                      : 'Ninguna copia exportada en esta sesión'}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-lg text-slate-700">
                <p className="font-medium text-blue-900 mb-1">Privacidad y soberanía de tus finanzas</p>
                <p>
                  Con el Modo Local-First activado, tus datos no se transmiten a servidores externos ni a la nube.
                  Toda la lectura y escritura se realiza de forma directa en el almacenamiento del sistema operativo.
                </p>
              </div>

              <div className="pt-2 flex flex-col space-y-2">
                <button
                  onClick={handleExportJsonBackup}
                  className="w-full flex items-center justify-center space-x-2 py-2 px-3 border border-slate-300 rounded-md font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Database className="w-4 h-4 text-slate-500" />
                  <span>Crear respaldo de seguridad completo en un clic (JSON)</span>
                </button>
              </div>

              <ExternalOcrSettings config={metadata.externalOcr} onSave={handleSaveExternalOcr} />
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <label className="flex items-center space-x-2 cursor-pointer text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={metadata.isLocalFirst}
                  onChange={(e) => toggleLocalFirst(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Mantener Modo Local-First activo</span>
              </label>

              <button
                onClick={() => setShowLocalFirstModal(false)}
                className="px-4 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-900 text-white rounded-md transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

const ExternalOcrSettings: React.FC<{
  config?: ExternalOcrConfig;
  onSave: (config: ExternalOcrConfig) => void;
}> = ({ config, onSave }) => {
  const [enabled, setEnabled] = useState(() => config?.enabled ?? false);
  const [endpointUrl, setEndpointUrl] = useState(() => config?.endpointUrl ?? '');
  const [modelName, setModelName] = useState(() => config?.modelName ?? '');
  const [apiKey, setApiKey] = useState(() => config?.apiKey ?? '');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSave({ enabled, endpointUrl: endpointUrl.trim(), modelName: modelName.trim(), apiKey });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-slate-200 p-3">
      <div>
        <h4 className="font-semibold text-slate-800">Proveedor OCR externo (opcional)</h4>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          Solo se usa cuando el Modo Local-First está desactivado. El ticket se enviará al endpoint que configures.
        </p>
      </div>
      <label className="flex items-center gap-2 font-medium text-slate-700">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
        />
        Activar proveedor externo compatible con OpenAI Chat Completions
      </label>
      <label className="block font-medium text-slate-700">
        URL del endpoint
        <input
          type="url"
          value={endpointUrl}
          onChange={(event) => setEndpointUrl(event.target.value)}
          placeholder="https://api.ejemplo.com/v1/chat/completions"
          className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 font-normal"
        />
      </label>
      <label className="block font-medium text-slate-700">
        Modelo
        <input
          type="text"
          value={modelName}
          onChange={(event) => setModelName(event.target.value)}
          placeholder="gpt-4o-mini"
          className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 font-normal"
        />
      </label>
      <label className="block font-medium text-slate-700">
        Clave API (opcional)
        <input
          type="password"
          autoComplete="off"
          value={apiKey}
          onChange={(event) => setApiKey(event.target.value)}
          placeholder="Se conserva solo durante esta sesión"
          className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 font-normal"
        />
      </label>
      <p className="text-[10px] leading-relaxed text-slate-500">
        La clave API se mantiene en memoria mientras la aplicación está abierta y no se escribe en el almacenamiento local. No uses un proveedor externo con tickets que contengan información que no quieras compartir.
      </p>
      <button type="submit" className="rounded-md bg-slate-800 px-3 py-1.5 font-medium text-white hover:bg-slate-900">
        Guardar configuración OCR
      </button>
    </form>
  );
};
