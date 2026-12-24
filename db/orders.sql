\getenv orders_db_password ORDERS_DB_PASSWORD

BEGIN;
CREATE ROLE orders_setup NOLOGIN;
CREATE ROLE orders_app LOGIN PASSWORD :'orders_db_password';
GRANT USAGE, CREATE ON SCHEMA public TO orders_setup;

SET ROLE orders_setup;
CREATE TABLE orders (
    order_number integer PRIMARY KEY,
    item text NOT NULL,
    shipped boolean NOT NULL
);
INSERT INTO orders (order_number, item, shipped) VALUES
    (1001, 'Reusable water bottle', true),
    (1002, 'Canvas tote', false),
    (1003, 'Travel mug', true);

GRANT SELECT ON TABLE orders TO orders_app;
RESET ROLE;

GRANT CONNECT ON DATABASE orders TO orders_app;
GRANT USAGE ON SCHEMA public TO orders_app;
COMMIT;
