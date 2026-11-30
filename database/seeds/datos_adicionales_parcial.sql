-- Datos adicionales pequeños para probar recepciones y despachos parciales.
-- Requiere haber ejecutado database/migrations/20261130_estado_solicitud_parcial.sql.
-- Ejecutar una sola vez sobre la base que ya contiene los datos base.
-- No elimina ni reemplaza datos existentes.

BEGIN;

DO $$
DECLARE
    v_producto_id INTEGER;
    v_proveedor_id INTEGER;
    v_encargado_inv_id INTEGER;
    v_encargado_rec_id INTEGER;
    v_despachador_id INTEGER;
    v_area_id INTEGER;
    v_orden_id INTEGER;
    v_factura_id INTEGER;
    v_guia_id INTEGER;
    v_recepcion_id INTEGER;
    v_solicitud_id INTEGER;
    v_salida_id INTEGER;
    v_stock_anterior INTEGER;
    v_stock_resultante INTEGER;
BEGIN
    -- Protección contra duplicados y verificación de los datos base esperados.
    IF EXISTS (SELECT 1 FROM orden_compra WHERE numero_orden = 'OC-2026-006')
       OR EXISTS (SELECT 1 FROM solicitud_salida WHERE numero_solicitud = 'SOL-009')
       OR EXISTS (SELECT 1 FROM factura WHERE numero_factura = 'F001-000454')
       OR EXISTS (SELECT 1 FROM guia_remision WHERE numero_guia = 'T001-004130') THEN
        RAISE EXCEPTION 'Los datos adicionales OC-2026-006/SOL-009 ya existen; no se insertó nada.';
    END IF;

    SELECT producto_id INTO STRICT v_producto_id
      FROM producto WHERE codigo_sku = 'SAM-42' AND activo = TRUE;
    SELECT proveedor_id INTO STRICT v_proveedor_id
      FROM proveedor WHERE ruc = '20512345678' AND estado = 'ACTIVO';
    SELECT usuario_id INTO STRICT v_encargado_inv_id FROM encargado_inventario WHERE codigo_empleado = 'EMP-INV-01';
    SELECT usuario_id INTO STRICT v_encargado_rec_id FROM encargado_recepcion WHERE codigo_empleado = 'EMP-REC-01';
    SELECT usuario_id INTO STRICT v_despachador_id FROM responsable_despacho WHERE codigo_empleado = 'EMP-DES-01';
    SELECT area_id INTO STRICT v_area_id FROM area_ventas WHERE nombre_area = 'Tienda Centro Trujillo';

    -- Orden de 12 pares: se reciben 8 y quedan 4 pendientes del proveedor.
    INSERT INTO orden_compra (proveedor_id, encargado_inv_id, numero_orden, fecha_emision, estado)
    VALUES (v_proveedor_id, v_encargado_inv_id, 'OC-2026-006', '2026-11-28 09:00', 'PARCIAL')
    RETURNING orden_compra_id INTO v_orden_id;

    INSERT INTO detalle_orden_compra (orden_compra_id, producto_id, cantidad_solicitada, precio_unitario, subtotal)
    VALUES (v_orden_id, v_producto_id, 12, 210.00, 2520.00);

    UPDATE orden_compra SET monto_total = 2520.00 WHERE orden_compra_id = v_orden_id;

    INSERT INTO factura (numero_factura, fecha_emision, monto_total)
    VALUES ('F001-000454', '2026-11-29', 1680.00)
    RETURNING factura_id INTO v_factura_id;

    INSERT INTO guia_remision (numero_guia, fecha_traslado, transportista)
    VALUES ('T001-004130', '2026-11-29', 'Transportes Andinos S.A.C.')
    RETURNING guia_remision_id INTO v_guia_id;

    INSERT INTO informe_recepcion
        (orden_compra_id, encargado_rec_id, factura_id, guia_remision_id, numero_informe,
         fecha_recepcion, tiene_incidencia, observaciones)
    VALUES
        (v_orden_id, v_encargado_rec_id, v_factura_id, v_guia_id, 'REC-006',
         '2026-11-29 10:20', TRUE,
         'Recepción parcial: se recibieron 8 de 12 pares; quedan 4 pendientes de entrega del proveedor.')
    RETURNING recepcion_id INTO v_recepcion_id;

    INSERT INTO detalle_recepcion
        (recepcion_id, producto_id, cantidad_recibida, cantidad_danada, cantidad_faltante, conforme)
    VALUES (v_recepcion_id, v_producto_id, 8, 0, 4, FALSE);

    -- Ingresan al stock únicamente los 8 pares efectivamente recibidos.
    SELECT stock_disponible INTO v_stock_anterior
      FROM producto WHERE producto_id = v_producto_id FOR UPDATE;
    UPDATE producto SET stock_disponible = stock_disponible + 8
      WHERE producto_id = v_producto_id
      RETURNING stock_disponible INTO v_stock_resultante;
    INSERT INTO registro_inventario
        (producto_id, fecha_hora, tipo_movimiento, cantidad, stock_anterior, stock_resultante, documento_referencia)
    VALUES
        (v_producto_id, '2026-11-29 10:20', 'INGRESO', 8, v_stock_anterior, v_stock_resultante, 'REC-006');

    -- Ventas solicita 12 pares; tras confirmar externamente el despacho parcial,
    -- se despachan 6 y los otros 6 quedan pendientes en estado PARCIAL.
    INSERT INTO solicitud_salida (area_id, numero_solicitud, fecha_solicitud, estado, motivo_rechazo)
    VALUES (v_area_id, 'SOL-009', '2026-11-29 11:00', 'PARCIAL', NULL)
    RETURNING solicitud_id INTO v_solicitud_id;

    INSERT INTO detalle_solicitud_salida (solicitud_id, producto_id, cantidad_solicitada)
    VALUES (v_solicitud_id, v_producto_id, 12);

    INSERT INTO registro_salida
        (solicitud_id, responsable_desp_id, numero_salida, fecha_despacho, datos_traslado)
    VALUES
        (v_solicitud_id, v_despachador_id, 'SAL-005', '2026-11-29 11:30',
         'Parcial autorizado por Ventas (Rosa Quispe); se despachan 6 de 12 pares. Pendientes: 6.')
    RETURNING salida_id INTO v_salida_id;

    INSERT INTO detalle_salida (salida_id, producto_id, cantidad_despachada)
    VALUES (v_salida_id, v_producto_id, 6);

    SELECT stock_disponible INTO v_stock_anterior
      FROM producto WHERE producto_id = v_producto_id FOR UPDATE;
    IF v_stock_anterior < 6 THEN
        RAISE EXCEPTION 'Stock insuficiente para el despacho parcial de SOL-009.';
    END IF;
    UPDATE producto SET stock_disponible = stock_disponible - 6
      WHERE producto_id = v_producto_id
      RETURNING stock_disponible INTO v_stock_resultante;
    INSERT INTO registro_inventario
        (producto_id, fecha_hora, tipo_movimiento, cantidad, stock_anterior, stock_resultante, documento_referencia)
    VALUES
        (v_producto_id, '2026-11-29 11:30', 'SALIDA', 6, v_stock_anterior, v_stock_resultante, 'SAL-005');
END $$;

COMMIT;
