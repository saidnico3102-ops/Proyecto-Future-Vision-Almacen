-- Tarifas de prueba realistas declaradas por los proveedores activos.
-- Son precios de compra simulados para el proyecto; reemplázalos si recibes
-- cotizaciones reales. No modifica precios ya registrados.
-- Requiere ejecutar antes 20261130_precio_proveedor.sql.

BEGIN;

WITH tarifas(ruc, prefijo_sku, precio_unitario) AS (
    VALUES
        -- Distribuidora Deportiva Andina S.A.C.
        ('20512345678', 'SAM', 210.00::numeric),
        ('20512345678', 'FOR', 230.00::numeric),
        ('20512345678', 'SPE', 215.00::numeric),
        ('20512345678', 'DUN', 250.00::numeric),
        ('20512345678', 'AJ1', 380.00::numeric),
        ('20512345678', 'AF1', 260.00::numeric),
        ('20512345678', 'ULT', 330.00::numeric),
        ('20512345678', 'PEG', 290.00::numeric),
        -- Importaciones Calzado Premium E.I.R.L.
        ('20498765432', 'SAM', 205.00::numeric),
        ('20498765432', 'FOR', 224.00::numeric),
        ('20498765432', 'SPE', 209.00::numeric),
        ('20498765432', 'DUN', 244.00::numeric),
        ('20498765432', 'AJ1', 372.00::numeric),
        ('20498765432', 'AF1', 255.00::numeric),
        ('20498765432', 'ULT', 324.00::numeric),
        ('20498765432', 'PEG', 284.00::numeric),
        -- Sneakers del Pacífico S.A.C.
        ('20601234567', 'SAM', 216.00::numeric),
        ('20601234567', 'FOR', 237.00::numeric),
        ('20601234567', 'SPE', 222.00::numeric),
        ('20601234567', 'DUN', 258.00::numeric),
        ('20601234567', 'AJ1', 392.00::numeric),
        ('20601234567', 'AF1', 268.00::numeric),
        ('20601234567', 'ULT', 342.00::numeric),
        ('20601234567', 'PEG', 301.00::numeric)
)
INSERT INTO precio_proveedor (proveedor_id, producto_id, precio_unitario)
SELECT pr.proveedor_id, p.producto_id, t.precio_unitario
  FROM tarifas t
  JOIN proveedor pr ON pr.ruc = t.ruc AND pr.estado = 'ACTIVO'
  JOIN producto p ON split_part(p.codigo_sku, '-', 1) = t.prefijo_sku
                  AND p.activo = TRUE
ON CONFLICT (proveedor_id, producto_id) DO NOTHING;

COMMIT;
