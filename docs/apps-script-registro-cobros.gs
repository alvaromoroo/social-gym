/**
 * REGISTRO DE COBROS ONLINE · Social Gym
 * Recibe cada cobro de la web (Stripe) y lo apunta solo en esta hoja:
 *  1) una fila en «Control de caja» (FECHA, NOMBRE, CONCEPTO, VENDEDOR, TIPO=Tarjeta, ENTRADAS)
 *  2) el detalle (producto, importe, email, tipo, id de Stripe) en la pestaña «Cobros online»
 * No duplica: si Stripe repite el aviso, ignora el id ya registrado.
 *
 * PASOS (5 líneas):
 * 1. En la hoja: Extensiones > Apps Script. Borra lo que haya, pega TODO este archivo y cambia CLAVE por una clave larga que inventes (solo letras y números).
 * 2. Guarda (icono del disquete). Arriba elige la función «probar» y pulsa Ejecutar: acepta los permisos y comprueba que aparece una fila de prueba (bórrala después).
 * 3. Implementar > Nueva implementación > tipo «Aplicación web» · Ejecutar como: Yo · Quién tiene acceso: Cualquier persona > Implementar. Copia la URL que acaba en /exec.
 * 4. En Netlify (Site configuration > Environment variables) crea SHEET_LOG_URL = esa URL y SHEET_LOG_TOKEN = la misma CLAVE del paso 1.
 * 5. Haz un nuevo deploy de la web. Desde ese momento cada cobro real añade su fila sola.
 */

var CLAVE = 'CAMBIA_ESTA_CLAVE';

var HOJA_CAJA = 'Control de caja';
var HOJA_LOG = 'Cobros online';
var PRIMERA_FILA = 14;      // primera fila de movimientos en «Control de caja»
var VENDEDOR = 'WEB';       // aparece en la columna VENDEDOR
var TIPO_TARJETA = 2;       // en la hoja: 1 = Efectivo, 2 = Tarjeta
var FILAS_ATRAS = 400;      // cuánto mira hacia atrás para encontrar hueco

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    var p = JSON.parse(e.postData.contents);
    if (!CLAVE || CLAVE === 'CAMBIA_ESTA_CLAVE' || p.token !== CLAVE) {
      return salida({ ok: false, error: 'clave no valida' });
    }
    if (!p.id || !p.date) return salida({ ok: false, error: 'faltan datos' });
    return salida(registrar(p));
  } catch (err) {
    return salida({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function doGet() {
  return salida({ ok: true, mensaje: 'Registro de cobros activo' });
}

function salida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function registrar(p) {
  var ss = SpreadsheetApp.getActive();
  var tz = ss.getSpreadsheetTimeZone();
  var log = hojaLog(ss);

  // Idempotencia: ya registrado este id de Stripe
  if (log.getLastRow() > 1) {
    var ids = log.getRange(2, 7, log.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (ids[i][0] === p.id) return { ok: true, duplicado: true };
    }
  }

  var amount = Number(p.amount) || 0;
  var cliente = p.email || p.name || '';
  var concepto = 'WEB · ' + p.product + (p.kind === 'renovación' ? ' (renovación)' : p.kind === 'prueba' ? ' (prueba gratis)' : '');
  var fila = escribirEnCaja(ss, tz, p.date, cliente, concepto, amount);

  var fecha = Utilities.parseDate(p.date, tz, 'yyyy-MM-dd');
  log.appendRow([fecha, p.product, amount, p.name || '', p.email || '', p.kind, p.id, p.time || '', p.livemode ? 'real' : 'PRUEBA', fila]);
  var n = log.getLastRow();
  log.getRange(n, 1).setNumberFormat('dd/MM/yyyy');
  log.getRange(n, 3).setNumberFormat('#,##0.00 [$€-1]');
  return { ok: true, fila: fila };
}

function hojaLog(ss) {
  var sh = ss.getSheetByName(HOJA_LOG);
  if (!sh) {
    sh = ss.insertSheet(HOJA_LOG);
    sh.appendRow(['Fecha', 'Producto', 'Importe (IVA incl.)', 'Cliente', 'Email', 'Tipo', 'ID Stripe', 'Hora', 'Modo', 'Fila en Control de caja']);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, 10).setFontWeight('bold');
    sh.setColumnWidth(2, 260); sh.setColumnWidth(4, 180); sh.setColumnWidth(5, 240); sh.setColumnWidth(7, 300);
  }
  return sh;
}

// Busca un hueco en «Control de caja» y escribe el cobro. Devuelve la fila usada.
function escribirEnCaja(ss, tz, fechaIso, cliente, concepto, importe) {
  var sh = ss.getSheetByName(HOJA_CAJA);
  if (!sh) throw new Error('No encuentro la pestaña «' + HOJA_CAJA + '»');
  var total = sh.getMaxRows() - PRIMERA_FILA + 1;
  var colA = sh.getRange(PRIMERA_FILA, 1, total, 1).getValues();

  // última fila con fecha
  var ultFecha = -1;
  for (var i = colA.length - 1; i >= 0; i--) {
    if (colA[i][0] instanceof Date) { ultFecha = i; break; }
  }
  if (ultFecha < 0) ultFecha = 0;

  // zona a revisar: desde FILAS_ATRAS antes de la última fecha hasta 600 filas después
  var desde = Math.max(0, ultFecha - FILAS_ATRAS);
  var hasta = Math.min(colA.length - 1, ultFecha + 600);
  var datos = sh.getRange(PRIMERA_FILA + desde, 1, hasta - desde + 1, 6).getValues();

  function libre(r) { // B..F vacías (el 0 de las filas «AGUA» no cuenta como libre porque tienen concepto)
    for (var c = 1; c <= 5; c++) { if (r[c] !== '' && r[c] !== null) return false; }
    return true;
  }

  var destino = -1, mismaFecha = false;
  // 1) primera fila libre que ya tenga la fecha del cobro
  for (var j = 0; j < datos.length; j++) {
    var d = datos[j][0];
    if (d instanceof Date && Utilities.formatDate(d, tz, 'yyyy-MM-dd') === fechaIso && libre(datos[j])) {
      destino = j; mismaFecha = true; break;
    }
  }
  // 2) si no, la primera fila libre después de la última fila usada
  if (destino < 0) {
    var ultUsada = -1;
    for (var k = datos.length - 1; k >= 0; k--) { if (!libre(datos[k])) { ultUsada = k; break; } }
    for (var m = ultUsada + 1; m < datos.length; m++) {
      if (libre(datos[m])) { destino = m; break; }
    }
  }
  if (destino < 0) throw new Error('No hay filas libres en «' + HOJA_CAJA + '»');

  var fila = PRIMERA_FILA + desde + destino;
  if (!mismaFecha) {
    var celdaFecha = sh.getRange(fila, 1);
    celdaFecha.setValue(Utilities.parseDate(fechaIso, tz, 'yyyy-MM-dd'));
    celdaFecha.setNumberFormat('dd/MM/yyyy');
  }
  sh.getRange(fila, 2, 1, 3).setValues([[cliente, concepto, VENDEDOR]]); // NOMBRE, CONCEPTO, VENDEDOR
  sh.getRange(fila, 5).setValue(TIPO_TARJETA);                            // TIPO
  sh.getRange(fila, 6).setValue(importe);                                 // ENTRADAS
  return fila;
}

// Prueba manual: añade una fila de 0,01 € para comprobar permisos y hueco. Bórrala después.
function probar() {
  var hoy = Utilities.formatDate(new Date(), SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  var r = registrar({ id: 'prueba-' + new Date().getTime(), date: hoy, time: '00:00', product: 'PRUEBA (borrar)', amount: 0.01, name: 'Prueba', email: 'prueba@socialgym.club', kind: 'primer pago', livemode: false });
  Logger.log(JSON.stringify(r));
}
