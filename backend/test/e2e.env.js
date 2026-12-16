// Runs before any test module is imported (ESM hoists imports, so this cannot live in the spec).
process.env.DB_NAME = 'techstore_test';
process.env.DB_SYNCHRONIZE = 'true';
