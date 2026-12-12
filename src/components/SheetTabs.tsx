import React, { useState } from 'react';
import { useExpenses } from '../context/ExpenseContext';
import { Plus, MoreHorizontal, Edit2, Copy, Trash2, X, Check } from 'lucide-react';

export const SheetTabs: React.FC = () => {
  const {
    sheets,
    activeSheetId,
    setActiveSheetId,
    createSheet,
    renameSheet,
    duplicateSheet,
    deleteSheet,
    expenses
  } = useExpenses();

  const [isCreating, setIsCreating] = useState(false);
  const [newSheetName, setNewSheetName] = useState('');
  const [editingSheetId, setEditingSheetId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [menuSheetId, setMenuSheetId] = useState<string | null>(null);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newSheetName.trim()) {
      createSheet(newSheetName.trim());
      setNewSheetName('');
      setIsCreating(false);
    }
  };

  const handleRenameSubmit = (id: string) => {
    if (editName.trim()) {
      renameSheet(id, editName.trim());
      setEditingSheetId(null);
    }
  };

  return (
    <div className="bg-slate-100/90 border-t border-slate-200 px-3 py-1 flex items-center justify-between text-xs select-none">
      <div className="flex items-center space-x-1 overflow-x-auto no-scrollbar py-0.5">
        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-2">
          Páginas:
        </span>

        {sheets.map((sheet) => {
          const isActive = sheet.id === activeSheetId;
          const isEditing = sheet.id === editingSheetId;

          return (
            <div
              key={sheet.id}
              className={`group relative flex items-center border rounded-md transition-all ${
                isActive
                  ? 'bg-white border-slate-300 shadow-xs text-slate-900 font-medium'
                  : 'bg-slate-200/60 border-transparent text-slate-600 hover:bg-white/60 hover:text-slate-800'
              }`}
            >
              {isEditing ? (
                <div className="flex items-center px-2 py-1 space-x-1">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRenameSubmit(sheet.id);
                      if (e.key === 'Escape') setEditingSheetId(null);
                    }}
                    autoFocus
                    className="w-28 px-1 py-0.5 text-xs bg-white border border-blue-500 rounded outline-hidden"
                  />
                  <button
                    onClick={() => handleRenameSubmit(sheet.id)}
                    className="text-emerald-600 hover:text-emerald-700 p-0.5"
                    title="Confirmar"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setEditingSheetId(null)}
                    className="text-slate-400 hover:text-slate-600 p-0.5"
                    title="Cancelar"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setActiveSheetId(sheet.id)}
                  className="px-3 py-1.5 text-xs flex items-center space-x-2"
                >
                  <span>{sheet.name}</span>
                </button>
              )}

              {/* Botón de opciones de página */}
              {!isEditing && (
                <div className="relative">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuSheetId(menuSheetId === sheet.id ? null : sheet.id);
                    }}
                    className={`p-1 mr-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 ${
                      isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    } transition-opacity`}
                    title="Opciones de página"
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>

                  {/* Menú contextual desplegable */}
                  {menuSheetId === sheet.id && (
                    <div
                      className="absolute bottom-full left-0 mb-1 w-36 bg-white border border-slate-200 shadow-lg rounded-md py-1 z-30 text-xs"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => {
                          setEditingSheetId(sheet.id);
                          setEditName(sheet.name);
                          setMenuSheetId(null);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-slate-50 flex items-center space-x-2 text-slate-700"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                        <span>Renombrar</span>
                      </button>

                      <button
                        onClick={() => {
                          duplicateSheet(sheet.id);
                          setMenuSheetId(null);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-slate-50 flex items-center space-x-2 text-slate-700"
                      >
                        <Copy className="w-3.5 h-3.5 text-slate-400" />
                        <span>Duplicar página</span>
                      </button>

                      <div className="my-1 border-t border-slate-100" />

                      <button
                        onClick={() => {
  const count = expenses.filter(expense => expense.sheetId === sheet.id).length;
  if (count > 0) {
    const ok = window.confirm(
      `¿Eliminar la página "${sheet.name}" con ${count} gastos? Esta acción no se puede deshacer.`
    );
    if (!ok) return;
  }
  deleteSheet(sheet.id);
  setMenuSheetId(null);
}}
                        className="w-full text-left px-3 py-1.5 hover:bg-red-50 flex items-center space-x-2 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                        <span>Eliminar</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Añadir nueva página */}
        {isCreating ? (
          <form onSubmit={handleCreateSubmit} className="flex items-center space-x-1 pl-1">
            <input
              type="text"
              placeholder="Nombre de página..."
              value={newSheetName}
              onChange={(e) => setNewSheetName(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setIsCreating(false)}
              autoFocus
              className="w-36 px-2 py-1 text-xs bg-white border border-blue-500 rounded-md outline-hidden"
            />
            <button
              type="submit"
              className="px-2 py-1 bg-blue-600 text-white rounded text-xs font-medium hover:bg-blue-700"
            >
              Añadir
            </button>
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </form>
        ) : (
          <button
            onClick={() => setIsCreating(true)}
            className="flex items-center space-x-1 px-2.5 py-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-200/80 transition-colors"
            title="Crear nueva hoja o periodo"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva página</span>
          </button>
        )}
      </div>

      <div className="text-[11px] text-slate-500 hidden md:block">
        Haz clic en una página para alternar el periodo de trabajo
      </div>
    </div>
  );
};
