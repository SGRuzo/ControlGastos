# Control de Gastos

Aplicación de escritorio para registrar, organizar y revisar gastos localmente, sin depender de un servidor ni enviar información financiera a la nube.

## Demo y capturas

Control de Gastos es una aplicación de escritorio y no hay una demo pública configurada. Tampoco se incluye actualmente una captura de pantalla del programa; se puede añadir aquí cuando esté disponible.

## Funcionalidades

- **Registro de gastos:** concepto, categoría, importe, fecha, método de pago, estado, notas, referencia de factura, etiquetas e indicadores de gasto deducible o recurrente.
- **Dos formas de trabajar:**
  - **Vista Tabla:** consulta los apuntes de una página, busca por concepto, categoría, nota o etiqueta, filtra por categoría y estado, ordena por fecha, concepto, categoría o importe y pagina los resultados (12 por página).
  - **Vista Interfaz:** selecciona un apunte en una lista lateral, edita todos sus campos y consulta el desglose de importes por categoría.
- **Páginas de trabajo:** crea, cambia, renombra, duplica o elimina páginas para organizar periodos, proyectos u otros grupos de gastos. Al duplicar una página también se duplican sus apuntes.
- **Sugerencias:** el historial de gastos ofrece autocompletado de conceptos y categorías y sugiere categorías para conceptos parecidos.
- **Importación CSV:** detecta separadores habituales, permite asignar columnas de fecha, concepto, categoría e importe, elegir formatos de fecha y separador decimal, y revisar una previsualización antes de confirmar.
- **Escaneo de tickets y facturas:** selecciona o arrastra imágenes JPG, PNG o WEBP y archivos PDF, o captura una fotografía con la cámara. El OCR local preprocesa la imagen en escala de grises y mejora el contraste; en PDF aprovecha primero la capa de texto y renderiza hasta las dos primeras páginas.
- **Extracción y revisión:** propone comercio, fecha, categoría, líneas e importes, base imponible, porcentaje e importe de IVA, total y método de pago. Antes de guardar, compara la suma de las líneas con el total y permite revisar y editar los campos, las líneas y los impuestos junto a la imagen del ticket.
- **Adjuntos locales:** al confirmar el gasto, la imagen procesada se guarda en IndexedDB y queda vinculada al registro para consultarla después desde Vista Interfaz.
- **OCR remoto opcional:** se puede configurar un endpoint compatible con OpenAI Chat Completions. Solo se utiliza si se desactiva el Modo Local-First y se activa el proveedor; el OCR local es la opción predeterminada y también sirve como respaldo si falla el proveedor.
- **Exportación:** genera un CSV para hojas de cálculo o una copia de seguridad JSON con las páginas y los gastos.
- **Deshacer:** permite revertir la eliminación de un gasto y retirar los registros de una importación reciente.
- **Atajos de teclado:** `Alt + 1` abre Vista Tabla, `Alt + 2` abre Vista Interfaz y `N` inicia un nuevo gasto (estos atajos no se activan mientras se escribe en un campo). En los formularios de creación o renombrado de páginas, `Escape` cancela la edición.

Al iniciar por primera vez, la aplicación carga páginas y gastos de ejemplo para mostrar las vistas y sus funciones.

## Instalación y uso

### Requisitos

- Node.js y npm, en versiones compatibles con Vite 8.
- Git para clonar el repositorio.
- Para ejecutar o empaquetar la aplicación de escritorio: Rust y los requisitos de desarrollo de Tauri 2 para tu sistema operativo. Consulta la [guía de prerrequisitos de Tauri](https://v2.tauri.app/start/prerequisites/).

### Ejecutar la interfaz en el navegador

```bash
git clone <URL_DEL_REPOSITORIO>
cd ControlGastos
npm install
npm run dev
```

Vite muestra en la terminal la dirección local de desarrollo; por configuración, el puerto es `1420`.

### Ejecutar la aplicación de escritorio

Con los prerrequisitos de Tauri instalados:

```bash
npx tauri dev
```

### Comprobaciones y compilación

```bash
npm run lint
npm run build
```

Para generar instaladores de escritorio:

```bash
npx tauri build
```

La configuración de Tauri define paquetes MSI y NSIS para Windows, y AppImage y DEB para Linux. Los artefactos se generan bajo `src-tauri/target/release/bundle/`, según el sistema y los objetivos disponibles.

## Tecnologías

- **Interfaz:** React 19 y TypeScript.
- **Desarrollo y compilación web:** Vite 8.
- **Estilos:** Tailwind CSS 4.
- **Aplicación de escritorio:** Tauri 2, con el núcleo nativo escrito en Rust.
- **Iconografía:** Lucide React.
- **OCR y documentos:** Tesseract.js 7 con motor, WASM y datos de idioma español incluidos localmente; PDF.js para leer texto y renderizar documentos PDF.
- **Persistencia:** `localStorage` para páginas y gastos, e IndexedDB para las imágenes de tickets, en el entorno local (navegador o WebView de escritorio).
- **Datos y backend:** no hay backend remoto ni base de datos obligatorios; el proveedor OCR externo se configura y activa de forma opcional.

## Decisiones técnicas y funcionamiento

### Arquitectura local-first

La interfaz React se ejecuta en el navegador durante el desarrollo y dentro de una WebView al empaquetarse con Tauri. El estado de páginas y gastos se guarda en `localStorage`, y los adjuntos de tickets se guardan en IndexedDB; no se requiere una cuenta ni conexión a un servicio remoto. El OCR local usa recursos empaquetados con la aplicación, por lo que no necesita descargar el motor ni el diccionario al escanear por primera vez. El almacenamiento del navegador y el de la WebView de escritorio son entornos distintos, por lo que los datos no se sincronizan automáticamente entre ambos ni entre dispositivos.

Las copias de seguridad son manuales: exporta un CSV para trabajar con los gastos en una hoja de cálculo o exporta un JSON para conservar páginas y gastos juntos. La copia JSON incluye los datos de los gastos y la referencia a sus tickets, pero no los archivos de imagen guardados en IndexedDB. La aplicación actualmente no ofrece una función para restaurar o importar ese JSON; la importación disponible es de archivos CSV.

El proveedor externo es opcional y compatible con el formato de Chat Completions; al usarlo, la imagen del ticket se envía al endpoint configurado. La URL y el modelo se guardan localmente, pero la clave API solo permanece en memoria mientras la aplicación está abierta. No se recomienda procesar tickets sensibles con servicios externos. La cámara requiere permiso del sistema y un contexto seguro compatible.

### Importes precisos

Los importes se representan internamente como números enteros de céntimos (`amountCents`). Esta elección evita acumular errores de redondeo habituales al realizar cálculos monetarios con decimales binarios. La conversión a euros se realiza al mostrar, importar o exportar los valores.

### Estado compartido

`ExpenseContext` centraliza páginas, gastos, selección, filtros, vista activa, sugerencias y notificaciones. Los componentes de tabla, ficha, navegación y modales consumen ese estado común para reflejar los cambios sin duplicar la lógica de gestión.

### Organización del proyecto

```text
src/
  components/   Vistas, navegación, pestañas y ventanas modales, incluido el escáner y la revisión OCR
  context/      Estado compartido y acciones de páginas y gastos
  services/     Persistencia, procesamiento OCR/PDF, análisis y exportación
  types/        Tipos de dominio y configuración CSV
  utils/        Conversión, formato y suma de importes
public/
  tesseract/    Worker, motor WASM y datos de idioma para OCR sin red
  pdf/          Worker local de PDF.js
src-tauri/      Configuración y código nativo de la aplicación de escritorio
```

### Siguientes mejoras posibles

- Añadir restauración desde una copia JSON y opciones más completas de copia de seguridad.
- Incorporar pruebas automatizadas para importación, persistencia y cálculos monetarios.
- Permitir incluir los archivos de tickets en copias de seguridad y ampliar la lectura OCR a todas las páginas de documentos PDF.
- Permitir configurar moneda y preferencias regionales.
- Añadir sincronización entre dispositivos como función opcional, manteniendo el uso local como modo predeterminado.

## Licencia y contacto

El repositorio no incluye actualmente un archivo de licencia; los términos de uso y distribución no están especificados. No se ha configurado información de contacto ni una URL pública del repositorio en el proyecto. Añade esos datos aquí cuando estén definidos.
