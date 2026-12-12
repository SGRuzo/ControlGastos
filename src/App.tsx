import React, { useState, useEffect } from 'react';
import { ExpenseProvider, useExpenses } from './context/ExpenseContext';
import { Navbar } from './components/Navbar';
import { SheetTabs } from './components/SheetTabs';
import { TableView } from './components/TableView';
import { DetailsView } from './components/DetailsView';
import { ExpenseModal } from './components/ExpenseModal';
import { ImportCsvModal } from './components/ImportCsvModal';
import { TicketScannerModal } from './components/TicketScannerModal';
import { UpcomingPaymentsView } from './components/UpcomingPaymentsView';

const AppContent: React.FC = () => {
  const { currentView, setCurrentView } = useExpenses();
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isTicketScannerOpen, setIsTicketScannerOpen] = useState(false);
  const [initialReceiptFile, setInitialReceiptFile] = useState<File | null>(null);

  useEffect(() => {
    const handleDragOver = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('Files')) {
        event.preventDefault();
      }
    };

    const handleDrop = (event: DragEvent) => {
      if (event.defaultPrevented || !event.dataTransfer?.files.length) return;
      event.preventDefault();
      setInitialReceiptFile(event.dataTransfer.files[0]);
      setIsTicketScannerOpen(true);
    };

    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDrop);
    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('drop', handleDrop);
    };
  }, []);

  // Atajos de teclado ergonómicos para agilizar la entrada de datos
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignorar si el usuario está escribiendo en un input o textarea
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        return;
      }

      if (e.altKey && e.key === '1') {
        e.preventDefault();
        setCurrentView('table');
      } else if (e.altKey && e.key === '2') {
        e.preventDefault();
        setCurrentView('details');
      } else if (e.altKey && e.key === '3') {
        e.preventDefault();
        setCurrentView('upcoming');
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setIsExpenseModalOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setCurrentView]);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-50 text-slate-800">
      {/* Barra de navegación superior con selector de doble vista y Modo Local-First */}
      <Navbar
        onOpenImportModal={() => setIsImportModalOpen(true)}
        onOpenNewExpenseModal={() => setIsExpenseModalOpen(true)}
        onOpenTicketScanner={() => setIsTicketScannerOpen(true)}
      />

      {/* Área de trabajo con doble vista integrada */}
      <main className="flex-1 overflow-hidden relative">
        {currentView === 'table' && <TableView />}
        {currentView === 'details' && <DetailsView />}
        {currentView === 'upcoming' && <UpcomingPaymentsView />}
      </main>

      {/* Pestañas de páginas tipo Excel en la barra inferior */}
      <SheetTabs />

      {/* Modales de alta e importación */}
      <ExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
      />

      <ImportCsvModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
      />

      <TicketScannerModal
        isOpen={isTicketScannerOpen}
        initialFile={initialReceiptFile}
        onClearInitialFile={() => setInitialReceiptFile(null)}
        onClose={() => {
          setIsTicketScannerOpen(false);
          setInitialReceiptFile(null);
        }}
      />
    </div>
  );
};

export function App() {
  return (
    <ExpenseProvider>
      <AppContent />
    </ExpenseProvider>
  );
}

export default App;
