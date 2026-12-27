// Any setup scripts you might need go here

// Load .env files
import 'dotenv/config'

// Tests must never write to the database that the site uses
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
