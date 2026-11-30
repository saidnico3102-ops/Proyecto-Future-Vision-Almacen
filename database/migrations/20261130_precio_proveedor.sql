BEGIN;

-- Tarifa vigente declarada para un producto por un proveedor.
-- detalle_orden_compra conserva la copia histórica del precio al emitir cada orden.
CREATE TABLE IF NOT EXISTS precio_proveedor (
    proveedor_id INT NOT NULL REFERENCES proveedor(proveedor_id) ON DELETE CASCADE,
    producto_id INT NOT NULL REFERENCES producto(producto_id) ON DELETE CASCADE,
    precio_unitario DECIMAL(10,2) NOT NULL CHECK (precio_unitario > 0),
    PRIMARY KEY (proveedor_id, producto_id)
);

COMMIT;
