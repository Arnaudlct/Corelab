import dotenv from 'dotenv';

dotenv.config({
    path: `.env.test`
});

const dbName = process.env.DB_NAME;

if (!dbName || !dbName.endsWith("test_db")) {
    throw new Error(`Tests refusés : la base "${dbName}" n'est pas une base de test.`);
}