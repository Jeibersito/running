const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
// Permite abrir index.html directamente desde http://localhost:3000/index.html
app.use(express.static(__dirname));

// Configuración de tu cuenta receptora (Banco Provincial)
const CUENTA_RECEPTORA = {
    bancoCodigo: '0108',
    bancoNombre: 'Banco Provincial',
    cedula: '33527506',
    telefono: '04126194872',
    montoRequerido: 100.00
};

// Base de datos en memoria
const corredoresInscritos = [];
let contadorDorsal = 100;

// Movimientos recibidos en Banco Provincial (pruebas + referencias cargadas manualmente)
const movimientosProvincial = [
    { referencia: '123456', monto: 100.00, origen: 'PRUEBA', usada: false },
    { referencia: '654321', monto: 100.00, origen: 'PRUEBA', usada: false },
    { referencia: '999999', monto: 50.00,  origen: 'PRUEBA', usada: false }
];

// -------------------------------------------------------------------------
// 1. RUTA MANUAL PARA CARGAR REFERENCIAS RECIBIDAS EN TU IPHONE (100 Bs.)
// -------------------------------------------------------------------------
app.post('/admin/agregar-referencia', (req, res) => {
    const { referencia, monto } = req.body;
    const refLimpia = String(referencia || '').trim();
    const montoNum = Number(monto ?? CUENTA_RECEPTORA.montoRequerido);

    if (!refLimpia || Number.isNaN(montoNum) || montoNum <= 0) {
        return res.status(400).json({ ok: false, error: 'Indica una referencia válida y un monto.' });
    }

    const yaExiste = movimientosProvincial.some(m => m.referencia === refLimpia);
    if (yaExiste) {
        return res.status(409).json({ ok: false, error: `La referencia #${refLimpia} ya estaba cargada.` });
    }

    movimientosProvincial.push({
        referencia: refLimpia,
        monto: montoNum,
        origen: 'MANUAL_IPHONE',
        fecha: new Date().toLocaleString('es-VE'),
        usada: false
    });

    console.log(`✍️ REF MANUAL CARGADA: #${refLimpia} | Monto: ${montoNum.toFixed(2)} Bs.`);
    return res.json({ ok: true, referencia: refLimpia, monto: montoNum });
});

// -------------------------------------------------------------------------
// 2. RUTA DE VALIDACIÓN DE PAGO MÓVIL DEL CORREDOR (100 Bs.)
// -------------------------------------------------------------------------
app.post('/validar-pago-movil', (req, res) => {
    const { nombre, cedula, distancia, bancoEmisor, telefonoEmisor, referencia } = req.body;
    const refLimpia = String(referencia || '').trim();

    // Evita que usen la misma referencia dos veces
    const yaRegistrada = corredoresInscritos.some(c => c.referencia === refLimpia);
    if (yaRegistrada) {
        return res.json({
            aprobado: false,
            mensaje: `La referencia #${refLimpia} ya fue usada para otra inscripción.`
        });
    }

    // Busca el pago en los movimientos de Banco Provincial (o prefijo "00" en modo test)
    let pagoEncontrado = movimientosProvincial.find(m => m.referencia === refLimpia);

    if (!pagoEncontrado && refLimpia.startsWith('00')) {
        pagoEncontrado = { referencia: refLimpia, monto: CUENTA_RECEPTORA.montoRequerido, usada: false };
    }

    if (!pagoEncontrado) {
        return res.json({
            aprobado: false,
            mensaje: `No se encontró un Pago Móvil de ${CUENTA_RECEPTORA.montoRequerido.toFixed(2)} Bs. con referencia #${refLimpia} en Banco Provincial (${CUENTA_RECEPTORA.telefono}).`
        });
    }

    // Valida que el monto cubra los 100,00 Bs.
    if (pagoEncontrado.monto < CUENTA_RECEPTORA.montoRequerido) {
        return res.json({
            aprobado: false,
            mensaje: `Monto incompleto: entraron ${pagoEncontrado.monto.toFixed(2)} Bs. y la tarifa es de ${CUENTA_RECEPTORA.montoRequerido.toFixed(2)} Bs.`
        });
    }

    // Aprueba la inscripción y asigna dorsal
    pagoEncontrado.usada = true;
    const nuevoDorsal = ++contadorDorsal;

    const registro = {
        dorsal: nuevoDorsal,
        nombre,
        cedula,
        distancia,
        bancoEmisor,
        telefonoEmisor,
        referencia: refLimpia,
        cuentaDestino: `${CUENTA_RECEPTORA.bancoNombre} (${CUENTA_RECEPTORA.telefono})`,
        montoPagado: `${pagoEncontrado.monto.toFixed(2)} Bs.`,
        fechaValidacion: new Date().toLocaleString('es-VE')
    };

    corredoresInscritos.push(registro);
    console.log(`✅ PAGO PROVINCIAL VALIDADO: ${nombre} | Ref: #${refLimpia} | Dorsal #${nuevoDorsal}`);

    return res.json({
        aprobado: true,
        dorsal: nuevoDorsal,
        monto: pagoEncontrado.monto.toFixed(2)
    });
});

// -------------------------------------------------------------------------
// 3. RUTA PARA VER CORREDORES INSCRITOS Y REFERENCIAS CARGADAS
// -------------------------------------------------------------------------
app.get('/inscritos', (req, res) => {
    res.json(corredoresInscritos);
});

app.get('/movimientos', (req, res) => {
    res.json(movimientosProvincial);
});

app.listen(3000, () => {
    console.log('🚀 Servidor activo en http://localhost:3000');
    console.log(`🏦 Cuenta receptora: ${CUENTA_RECEPTORA.bancoNombre} | CI: ${CUENTA_RECEPTORA.cedula} | Tlf: ${CUENTA_RECEPTORA.telefono}`);
}); const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor activo en puerto ${PORT}`));