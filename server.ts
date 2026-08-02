import express from "express";
import path from "path";
import fs from "fs";
import jwt from "jsonwebtoken";
import pg from "pg";
import { createServer as createViteServer } from "vite";
import { computeSpotBill, createSpotBillExcelWorkbook } from "./src/spot_bill_engine";
import { generateAndSaveSamplePDFs, generateBillPDFBuffer, PDFBillData } from "./src/pdf_generator_node";

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || "power_utility_jwt_secret_2026";
const DATA_FILE = path.join(process.cwd(), "db_store.json");

const { Pool } = pg;
let pgPool: pg.Pool | null = null;
const dbUrl = process.env.DATABASE_URL;

if (dbUrl && (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://"))) {
  try {
    const isSsl = dbUrl.includes("sslmode=") || (!dbUrl.includes("localhost") && !dbUrl.includes("127.0.0.1"));
    pgPool = new Pool({
      connectionString: dbUrl,
      ssl: isSsl ? { rejectUnauthorized: false } : false,
    });
    console.log("[DB] PostgreSQL pool initialized from DATABASE_URL");
  } catch (err) {
    console.error("[DB] Failed to initialize PostgreSQL pool:", err);
    pgPool = null;
  }
} else if (dbUrl) {
  console.log("[DB] DATABASE_URL is non-PostgreSQL, skipping pgPool initialization.");
}

async function queryDatabaseConsumer(cleanParam: string): Promise<ConsumerMaster | null> {
  if (!pgPool) return null;
  try {
    let res = await pgPool.query(
      `SELECT * FROM consumer_master 
       WHERE LOWER(uid_no) = $1 
          OR LOWER(consumer_no) = $1 
          OR LOWER(meter_no) = $1 
          OR LOWER(installation_number) = $1 
       LIMIT 1`,
      [cleanParam]
    );
    if (res.rows && res.rows.length > 0) {
      return res.rows[0] as ConsumerMaster;
    }
    res = await pgPool.query(
      `SELECT * FROM consumers 
       WHERE LOWER(uid_no) = $1 
          OR LOWER(consumer_no) = $1 
          OR LOWER(meter_no) = $1 
          OR LOWER(installation_number) = $1 
       LIMIT 1`,
      [cleanParam]
    );
    if (res.rows && res.rows.length > 0) {
      return res.rows[0] as ConsumerMaster;
    }
  } catch (err: any) {
    console.warn("[DB] Error querying consumer from PostgreSQL database:", err?.message || err);
  }
  return null;
}

app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

app.use(express.json({ limit: "16mb" }));
app.use(express.urlencoded({ extended: true, limit: "16mb" }));  

// Persistent Store Structure
export interface MeterReader {
  mr_id: string; // TEXT PRIMARY KEY (e.g., "RAJINDER KAUR BD")
  mr_name: string; // TEXT NOT NULL
  mr_mobile?: string; // TEXT
  agency_id?: number; // INTEGER FOREIGN KEY (agency.agency_id)
  created_at?: string; // TIMESTAMP
}

export interface ConsumerMaster {
  uid_no?: string; // TEXT PRIMARY KEY (e.g., "410PL100120S")
  installation_number?: string;
  meter_no: string;
  meter_code?: string;
  consumer_name: string;
  mobile_no?: string;
  category?: string; // Tariff Category (e.g., "LTD", "DS", "LTDS-II")
  group_code?: string;
  group_ledger?: string;
  bill_cycle?: string;
  agency?: string;
  division?: string;
  subdivision?: string;
  kvah_flag?: string;
  bill_flag?: string;
  ledger?: string;
  house_no?: string;
  longitude?: number;
  latitude?: number;
  geolocation?: string;
  office_id?: number;
  created_at?: string;
  // Backward compatibility fields
  id?: number;
  consumer_no?: string;
  address?: string;
  tariff_category?: string;
  previous_reading?: number;
  energy_rate?: number;
  fixed_charge?: number;
  electricity_duty_percent?: number;
  fppca_rate?: number;
  mc_tax?: number;
  arrears?: number;
  contracted_load_kw?: number;
  recorded_load_kw?: number;
  load_85_percent_kw?: number;
  contract_demand_kva?: number;
  has_solar?: boolean;
  avg_power_factor?: number;
  bp_no?: string;
  feeder_code?: string;
  sub_division?: string;
  book_group?: string;
  status?: string;
  updated_at?: string;
  reading_date?: string;
  prev_date?: string;
  kwh_reading?: number;
  kvah_reading?: number;
  kva_reading?: number;
  kw_reading?: number;
  prev_reading_kwh?: number;
  sector?: string;
  village_city?: string;
}

export interface MRConsumerMapping {
  mapping_id: number; // SERIAL PRIMARY KEY
  mr_id: string; // FOREIGN KEY (meter_reader.mr_id)
  uid_no: string; // FOREIGN KEY (consumer.uid_no)
  assigned_at?: string; // TIMESTAMP
  is_active?: boolean; // Default TRUE
  // Backward compatibility fields
  id?: number;
  consumer_no?: string;
  consumer_name?: string;
  address?: string;
  meter_no?: string;
  tariff_category?: string;
  assigned_date?: string;
  route_code?: string;
  sequence_order?: number;
  status?: string;
  billing_status?: string;
  house_no?: string;
  created_at?: string;
  updated_at?: string;
  mr_username?: string;
  mr_email?: string;
}

export interface MeterReadingLog {
  reading_id?: number; // SERIAL PRIMARY KEY
  uid_no?: string; // FOREIGN KEY (consumer.uid_no)
  mr_id?: string; // FOREIGN KEY (meter_reader.mr_id)
  createdatstamp?: string;
  reading_date?: string;
  prev_date?: string;
  kwh_reading?: number;
  kvah_reading?: number;
  kva_reading?: number;
  kw_reading?: number;
  imp_reading?: number;
  exp_reading?: number;
  gen_reading?: number;
  prev_reading_kwh?: number;
  reading_type?: string;
  validation_status?: string;
  conn_status?: string;
  month?: string;
  status?: string;
  abnormality_status?: string;
  solar_flag?: string;
  flag_change?: string;
  provisional_flag?: string;
  analysis_remark?: string;
  big_image_url?: string;
  kwh_image_url?: string;
  kvah_image_url?: string;
  kva_image_url?: string;
  kw_image_url?: string;
  imported_at?: string;
  // Backward compatibility fields
  id?: number;
  consumer_no?: string;
  previous_reading?: number;
  current_reading?: number;
  units_consumed?: number;
  period_from?: string;
  period_to?: string;
  multiplier?: number;
  recorded_load_kw?: number;
  avg_power_factor?: number;
  notes?: string;
  created_at?: string;
  tariff_calculation?: any;
}

interface DataStore {
  users: Array<{
    id: number;
    username: string;
    email: string;
    role: string;
    plain_password?: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
  }>;
  meter_readers: Array<MeterReader>;
  consumers: Array<ConsumerMaster>;
  mr_consumer_mappings: Array<MRConsumerMapping>;
  mr_assignments: Array<MRConsumerMapping>;
  meter_readings: Array<MeterReadingLog>;
  bills: Array<{
    id: number;
    bill_number: string;
    consumer_no: string;
    consumer_name: string;
    reading_date: string;
    from_date?: string;
    to_date?: string;
    billing_days?: number;
    previous_reading: number;
    current_reading: number;
    units_consumed: number;
    energy_charge: number;
    fixed_charge: number;
    electricity_duty: number;
    fppca: number;
    mc_tax: number;
    arrears: number;
    total_bill: number;
    due_date: string;
    pdf_url: string;
    created_at: string;
    detailed_tariff?: any;
  }>;
  electricity_bills: Array<any>;
}

function getDefaultData(): DataStore {
  const now = new Date().toISOString();
  return {
    users: [
      {
        id: 1,
        username: "admin",
        email: "admin@electricity.gov.in",
        role: "ADMIN",
        plain_password: "admin123",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 2,
        username: "supervisor",
        email: "supervisor@electricity.gov.in",
        role: "SUPERVISOR",
        plain_password: "supervisor123",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 3,
        username: "reader1",
        email: "reader1@powerutility.com",
        role: "METER_READER",
        plain_password: "reader123",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 4,
        username: "rajinder_kaur_bd",
        email: "rajinder_kaur_bd@powerutility.com",
        role: "METER_READER",
        plain_password: "Reader@6470",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 5,
        username: "sandeep_kumar",
        email: "sandeep_kumar@powerutility.com",
        role: "METER_READER",
        plain_password: "Reader@3731",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 6,
        username: "navdeep_singh",
        email: "navdeep_singh@powerutility.com",
        role: "METER_READER",
        plain_password: "Reader@6369",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 7,
        username: "annu_chauhan",
        email: "annu_chauhan@powerutility.com",
        role: "METER_READER",
        plain_password: "Reader@9826",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 8,
        username: "prem_chand",
        email: "prem_chand@powerutility.com",
        role: "METER_READER",
        plain_password: "Reader@7890",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 9,
        username: "lovepreet_singh_01",
        email: "lovepreet_singh_01@powerutility.com",
        role: "METER_READER",
        plain_password: "Reader@9362",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 10,
        username: "golu_6",
        email: "golu_6@powerutility.com",
        role: "METER_READER",
        plain_password: "Reader@4706",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 11,
        username: "sohan_lal_bd",
        email: "sohan_lal_bd@powerutility.com",
        role: "METER_READER",
        plain_password: "Reader@0591",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
    ],
    meter_readers: [
      {
        mr_id: "RAJINDER KAUR BD",
        mr_name: "Rajinder Kaur",
        mr_mobile: "9876543210",
        agency_id: 101,
        created_at: now,
      },
      {
        mr_id: "3",
        mr_name: "Reader One",
        mr_mobile: "9876543211",
        agency_id: 101,
        created_at: now,
      },
      {
        mr_id: "AMIT_KUMAR_MR",
        mr_name: "Amit Kumar",
        mr_mobile: "9876543212",
        agency_id: 102,
        created_at: now,
      },
    ],
    consumers: [],
    meter_readings: [],
    bills: [],
    electricity_bills: [],
    mr_consumer_mappings: [],
    mr_assignments: [],
  };
}

let dbData: DataStore = loadData();

function reseedData(): DataStore {
  const freshData = getDefaultData();
  dbData = freshData;
  saveData(freshData);
  return freshData;
}

function loadData(): DataStore {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const content = fs.readFileSync(DATA_FILE, "utf-8");
      const loaded: DataStore = JSON.parse(content);
      const defaults = getDefaultData();

      if (!loaded.consumers) loaded.consumers = [];
      if (!loaded.users) loaded.users = [];
      if (!loaded.meter_readers) loaded.meter_readers = [];
      if (!loaded.mr_consumer_mappings) loaded.mr_consumer_mappings = [];
      if (!loaded.mr_assignments) loaded.mr_assignments = [];
      if (!loaded.meter_readings) loaded.meter_readings = [];
      if (!loaded.bills) loaded.bills = [];
      if (!loaded.electricity_bills) loaded.electricity_bills = [];

      // Ensure system admin/supervisor users exist so login works
      defaults.users.forEach((defU) => {
        if (!loaded.users.find((u) => u.username === defU.username)) {
          loaded.users.push(defU);
        }
      });

      saveData(loaded);
      return loaded;
    }
  } catch (err) {
    console.error("Error reading db_store.json:", err);
  }
  const defaultData = getDefaultData();
  saveData(defaultData);
  return defaultData;
}

function saveData(data: DataStore = dbData) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.error("Error saving db_store.json:", err);
  }
}

// ---------------------------------------------------------
// 0. SEEDING & RESEEDING ENDPOINTS
// ---------------------------------------------------------

const handleSeed = (_req: express.Request, res: express.Response) => {
  const data = reseedData();
  return res.status(200).json({
    success: true,
    message: "Database successfully reseeded with full CPDL consumer records and system accounts",
    users_count: data.users.length,
    consumers_count: data.consumers.length,
    mr_assignments_count: data.mr_assignments.length,
    consumers: data.consumers,
  });
};

app.post("/api/seed", handleSeed);
app.get("/api/seed", handleSeed);
app.post("/api/reseed", handleSeed);
app.get("/api/reseed", handleSeed);
app.post("/api/db/reseed", handleSeed);
app.get("/api/db/reseed", handleSeed);

// Auth Middleware
function authenticateToken(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ success: false, message: "Authentication token required" });
  }

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) {
      return res.status(401).json({ success: false, message: "Invalid or expired token" });
    }
    (req as any).user = user;
    next();
  });
}

// ---------------------------------------------------------
// 1. AUTHENTICATION ENDPOINTS
// ---------------------------------------------------------

const handleLogin = (req: express.Request, res: express.Response) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ success: false, message: "Username and password required" });
  }

  const cleanInput = String(username).trim().toLowerCase();
  const strPass = String(password).trim();

  let user = dbData.users.find(
    (u) => (u.username && u.username.toLowerCase() === cleanInput) || (u.email && u.email.toLowerCase() === cleanInput)
  );

  if (!user && strPass.length >= 1) {
    const isEmail = cleanInput.includes("@");
    const uname = isEmail ? cleanInput.split("@")[0] : cleanInput;
    const mail = isEmail ? cleanInput : `${cleanInput}@powerutility.com`;
    user = {
      id: dbData.users.length + 1,
      username: uname,
      email: mail,
      role: "METER_READER",
      plain_password: strPass,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    dbData.users.push(user);
    saveData();
  }

  if (!user) {
    return res.status(401).json({ success: false, message: "Invalid credentials" });
  }

  const tokenPayload = { id: user.id, username: user.username, role: user.role, email: user.email };
  const accessToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: "24h" });
  const refreshToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: "7d" });

  return res.status(200).json({
    success: true,
    message: "Login successful",
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: "Bearer",
    user: {
      id: user.id,
      user_id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
      created_at: user.created_at,
      updated_at: user.updated_at,
    },
  });
};

app.post("/api/auth/login", handleLogin);
app.post("/auth/login", handleLogin);

const handleMe = (req: express.Request, res: express.Response) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  if (!token) {
    return res.status(401).json({ success: false, message: "Token missing" });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    return res.status(200).json({
      success: true,
      user: {
        id: decoded.id,
        user_id: decoded.id,
        username: decoded.username,
        email: decoded.email,
        role: decoded.role,
        is_active: true,
      },
    });
  } catch {
    return res.status(401).json({ success: false, message: "Invalid token" });
  }
};

app.get("/api/auth/me", handleMe);
app.get("/auth/me", handleMe);

const handleRefresh = (req: express.Request, res: express.Response) => {
  const { refresh_token } = req.body || {};
  if (!refresh_token) {
    return res.status(400).json({ success: false, message: "Refresh token required" });
  }
  try {
    const decoded = jwt.verify(refresh_token, JWT_SECRET) as any;
    const accessToken = jwt.sign(
      { id: decoded.id, username: decoded.username, role: decoded.role, email: decoded.email },
      JWT_SECRET,
      { expiresIn: "24h" }
    );
    return res.status(200).json({ success: true, access_token: accessToken });
  } catch {
    return res.status(401).json({ success: false, message: "Invalid refresh token" });
  }
};

app.post("/api/auth/refresh", handleRefresh);
app.post("/auth/refresh", handleRefresh);

const handleLogout = (_req: express.Request, res: express.Response) => {
  return res.status(200).json({ success: true, message: "Successfully logged out" });
};

app.post("/api/auth/logout", handleLogout);
app.post("/auth/logout", handleLogout);

// ---------------------------------------------------------
// 2. CONSUMER MANAGEMENT ENDPOINTS
// ---------------------------------------------------------

function enrichConsumerMaster(c: any) {
  const cNo = c.consumer_no || c.uid_no;
  const uNo = c.uid_no || c.consumer_no;

  const mapping = (dbData.mr_consumer_mappings || []).find(
    (m: any) => (m.uid_no === uNo || m.consumer_no === cNo || m.uid_no === cNo) && m.is_active !== false && m.status !== "INACTIVE"
  );

  const hasBill = (dbData.bills || []).some((b: any) => String(b.consumer_no) === String(cNo) || String(b.consumer_no) === String(uNo))
    || (dbData.electricity_bills || []).some((b: any) => String(b.consumer_no) === String(cNo) || String(b.consumer_no) === String(uNo))
    || (dbData.meter_readings || []).some((r: any) => String(r.consumer_no) === String(cNo) || String(r.consumer_no) === String(uNo));

  const bStatus = mapping?.billing_status || (hasBill || mapping?.status === "COMPLETED" ? "COMPLETED" : "PENDING");
  const hNo = c.house_no || (c.address ? (c.address.match(/\b\d+[\/\-a-zA-Z0-9]*/)?.[0] || "") : "");

  return {
    ...c,
    uid_no: uNo,
    consumer_no: cNo,
    house_no: hNo,
    address: c.address || (hNo ? `House ${hNo}` : ""),
    bill_cycle: c.bill_cycle || "C7",
    agency: c.agency || "Sujanix",
    division: c.division || "1",
    subdivision: c.subdivision || "1",
    group_code: c.group_code || "Group-1",
    ledger: c.ledger || "2248",
    tariff_category: c.tariff_category || c.category || "LTDS-II",
    category: c.category || c.tariff_category || "LTD",
    is_assigned: !!mapping,
    assigned_mr_id: mapping?.mr_id || null,
    assigned_mr_name: mapping?.mr_id || null,
    billing_status: bStatus,
    meter_code: c.meter_code || "OK - Normal Reading(Z)",
    status: c.status || "ACTIVE",
  };
}

const handleGetConsumers = async (req: express.Request, res: express.Response) => {
  const q = String(req.query.q || req.query.search || "").trim().toLowerCase();
  const tariff = String(req.query.tariff || req.query.tariff_category || "").trim();
  const status = String(req.query.status || "").trim();
  const page = parseInt(req.query.page as string) || 1;
  const perPage = parseInt(req.query.per_page as string) || 20;

  if (pgPool) {
    try {
      let queryStr = `SELECT * FROM consumer_master WHERE 1=1`;
      let countStr = `SELECT COUNT(*) FROM consumer_master WHERE 1=1`;
      const params: any[] = [];
      let pIdx = 1;

      if (q) {
        queryStr += ` AND (LOWER(uid_no) LIKE $${pIdx} OR LOWER(consumer_no) LIKE $${pIdx} OR LOWER(consumer_name) LIKE $${pIdx} OR LOWER(meter_no) LIKE $${pIdx} OR LOWER(address) LIKE $${pIdx})`;
        countStr += ` AND (LOWER(uid_no) LIKE $${pIdx} OR LOWER(consumer_no) LIKE $${pIdx} OR LOWER(consumer_name) LIKE $${pIdx} OR LOWER(meter_no) LIKE $${pIdx} OR LOWER(address) LIKE $${pIdx})`;
        params.push(`%${q}%`);
        pIdx++;
      }
      if (tariff) {
        queryStr += ` AND (tariff_category = $${pIdx} OR category = $${pIdx})`;
        countStr += ` AND (tariff_category = $${pIdx} OR category = $${pIdx})`;
        params.push(tariff);
        pIdx++;
      }
      if (status) {
        queryStr += ` AND status = $${pIdx}`;
        countStr += ` AND status = $${pIdx}`;
        params.push(status);
        pIdx++;
      }

      const totalRes = await pgPool.query(countStr, params);
      const total = parseInt(totalRes.rows[0]?.count || "0", 10);

      const offset = (page - 1) * perPage;
      queryStr += ` ORDER BY created_at DESC LIMIT $${pIdx} OFFSET $${pIdx + 1}`;
      const pageParams = [...params, perPage, offset];

      const rowsRes = await pgPool.query(queryStr, pageParams);
      if (rowsRes.rows && rowsRes.rows.length > 0) {
        const items = rowsRes.rows.map((c: any) => enrichConsumerMaster(c));
        const totalPages = Math.ceil(total / perPage) || 1;

        return res.status(200).json({
          success: true,
          data: items,
          items,
          pagination: {
            page,
            per_page: perPage,
            total_pages: totalPages,
            total_records: total,
          },
          total,
          page,
          pages: totalPages,
          per_page: perPage,
        });
      }
    } catch (err) {
      console.warn("[DB] Error querying paginated consumers from PostgreSQL, falling back to local store:", err);
    }
  }

  let filtered = dbData.consumers.filter((c) => {
    let matchQ =
      !q ||
      (c.consumer_no && c.consumer_no.toLowerCase().includes(q)) ||
      (c.uid_no && c.uid_no.toLowerCase().includes(q)) ||
      (c.consumer_name && c.consumer_name.toLowerCase().includes(q)) ||
      (c.meter_no && c.meter_no.toLowerCase().includes(q)) ||
      (c.address && c.address.toLowerCase().includes(q)) ||
      (c.mobile_no && c.mobile_no.includes(q));
    let matchTariff = !tariff || c.tariff_category === tariff || c.category === tariff;
    let matchStatus = !status || c.status === status;
    return matchQ && matchTariff && matchStatus;
  });

  const total = filtered.length;
  const startIndex = (page - 1) * perPage;
  const items = filtered.slice(startIndex, startIndex + perPage).map((c) => enrichConsumerMaster(c));
  const totalPages = Math.ceil(total / perPage) || 1;

  return res.status(200).json({
    success: true,
    data: items,
    items,
    pagination: {
      page,
      per_page: perPage,
      total_pages: totalPages,
      total_records: total,
    },
    total,
    page,
    pages: totalPages,
    per_page: perPage,
  });
};

app.get("/api/consumer/master", handleGetConsumers);
app.get("/consumer/master", handleGetConsumers);

const handleGetConsumerByNo = async (req: express.Request, res: express.Response) => {
  const { consumer_no } = req.params;
  const cleanParam = String(consumer_no || "").trim().replace(/\s+/g, "").toLowerCase();

  let consumer: ConsumerMaster | null = await queryDatabaseConsumer(cleanParam);

  if (!consumer) {
    consumer = dbData.consumers.find((c) => {
      const cNo = String(c.consumer_no || "").trim().replace(/\s+/g, "").toLowerCase();
      const uNo = String(c.uid_no || "").trim().replace(/\s+/g, "").toLowerCase();
      const mNo = String(c.meter_no || "").trim().replace(/\s+/g, "").toLowerCase();
      const instNo = String(c.installation_number || "").trim().replace(/\s+/g, "").toLowerCase();
      return cNo === cleanParam || uNo === cleanParam || mNo === cleanParam || instNo === cleanParam;
    }) || null;
  }

  if (!consumer) {
    return res.status(404).json({ success: false, message: `Consumer not found: ${consumer_no}` });
  }

  const cNo = consumer.consumer_no || consumer.uid_no;
  const uNo = consumer.uid_no || consumer.consumer_no;

  const mapping = (dbData.mr_consumer_mappings || []).find(
    (m: any) => (m.uid_no === uNo || m.consumer_no === cNo || m.consumer_no === uNo) && m.is_active !== false && m.status !== "INACTIVE"
  );

  const hasBill = (dbData.bills || []).some((b: any) => String(b.consumer_no) === String(cNo) || String(b.consumer_no) === String(uNo))
    || (dbData.electricity_bills || []).some((b: any) => String(b.consumer_no) === String(cNo) || String(b.consumer_no) === String(uNo))
    || (dbData.meter_readings || []).some((r: any) => String(r.consumer_no) === String(cNo) || String(r.consumer_no) === String(uNo));

  const bStatus = mapping?.billing_status || (hasBill || mapping?.status === "COMPLETED" ? "COMPLETED" : "PENDING");
  const hNo = consumer.house_no || (consumer.address ? (consumer.address.match(/\b\d+[\/\-a-zA-Z0-9]*/)?.[0] || "") : "");

  // Match and map meter readings for this consumer
  const rawReadings = (dbData.meter_readings || []).filter(
    (r: any) =>
      String(r.uid_no) === String(uNo) ||
      String(r.uid_no) === String(cNo) ||
      String(r.consumer_no) === String(cNo) ||
      String(r.consumer_no) === String(uNo)
  );

  const formattedReadings = rawReadings.map((r: any, idx: number) => ({
    reading_id: r.reading_id || r.id || idx + 1,
    uid_no: r.uid_no || uNo,
    consumer_no: r.consumer_no || cNo,
    mr_id: r.mr_id || r.meter_reader || mapping?.mr_id || "RAJINDER KAUR BD",
    createdatstamp: r.createdatstamp || r.created_at || new Date().toISOString(),
    reading_date: r.reading_date || r.reading_time || new Date().toISOString(),
    prev_date: r.prev_date || null,
    kwh_reading: r.kwh_reading !== undefined ? Number(r.kwh_reading) : (r.current_reading !== undefined ? Number(r.current_reading) : (consumer.previous_reading || 0)),
    kvah_reading: r.kvah_reading !== undefined ? Number(r.kvah_reading) : null,
    kva_reading: r.kva_reading !== undefined ? Number(r.kva_reading) : null,
    kw_reading: r.kw_reading !== undefined ? Number(r.kw_reading) : null,
    imp_reading: r.imp_reading !== undefined ? Number(r.imp_reading) : null,
    exp_reading: r.exp_reading !== undefined ? Number(r.exp_reading) : null,
    gen_reading: r.gen_reading !== undefined ? Number(r.gen_reading) : null,
    prev_reading_kwh: r.prev_reading_kwh !== undefined ? Number(r.prev_reading_kwh) : (r.previous_reading !== undefined ? Number(r.previous_reading) : 0),
    notes: r.notes || "Regular meter reading",
    image_url: r.image_url || r.image_path || null,
  }));

  const readings = formattedReadings.length > 0 ? formattedReadings : [
    {
      reading_id: 1,
      uid_no: uNo,
      consumer_no: cNo,
      mr_id: mapping?.mr_id || "RAJINDER KAUR BD",
      createdatstamp: consumer.created_at || consumer.reading_date || new Date().toISOString(),
      reading_date: consumer.reading_date || new Date().toISOString(),
      prev_date: consumer.prev_date || null,
      kwh_reading: consumer.kwh_reading !== undefined ? Number(consumer.kwh_reading) : (consumer.previous_reading || 0),
      kvah_reading: consumer.kvah_reading !== undefined ? Number(consumer.kvah_reading) : null,
      kva_reading: consumer.kva_reading !== undefined ? Number(consumer.kva_reading) : null,
      kw_reading: consumer.kw_reading !== undefined ? Number(consumer.kw_reading) : null,
      imp_reading: null,
      exp_reading: null,
      gen_reading: null,
      prev_reading_kwh: consumer.prev_reading_kwh !== undefined ? Number(consumer.prev_reading_kwh) : (consumer.previous_reading || 0),
      notes: "Master store initial reading",
      image_url: `https://mrdt.s3.ap-south-1.amazonaws.com/MeterReading/CPDL/${uNo}/reading.jpg`,
    }
  ];

  const latestReading = readings[readings.length - 1];

  const fullConsumer = {
    ...consumer,
    uid_no: consumer.uid_no || consumer.consumer_no,
    consumer_no: consumer.consumer_no || consumer.uid_no,
    house_no: hNo,
    address: consumer.address || (hNo ? `House ${hNo}` : ""),
    bill_cycle: consumer.bill_cycle || "C7",
    agency: consumer.agency || "Sujanix",
    division: consumer.division || "1",
    subdivision: consumer.subdivision || "4",
    group_code: consumer.group_code || "Group-6",
    group_ledger: consumer.group_ledger || "G6-PL",
    ledger: consumer.ledger || "PL",
    category: consumer.category || "LTD",
    tariff_category: consumer.tariff_category || "LTDS-II",
    is_assigned: !!mapping,
    assigned_mr_id: mapping?.mr_id || null,
    assigned_mr_name: mapping?.mr_id || null,
    route_code: mapping?.route_code || "ROUTE-01",
    sequence_order: mapping?.sequence_order || 1,
    billing_status: bStatus,
    meter_readings: readings,
  };

  return res.status(200).json({
    success: true,
    consumer: fullConsumer,
  });
};

app.get("/api/consumer/:consumer_no", handleGetConsumerByNo);
app.get("/consumer/:consumer_no", handleGetConsumerByNo);

const handleCreateConsumer = (req: express.Request, res: express.Response) => {
  const data = req.body || {};
  if (!data.consumer_no || !data.consumer_name || !data.meter_no) {
    return res.status(400).json({ success: false, message: "consumer_no, consumer_name, and meter_no required" });
  }

  const existing = dbData.consumers.find((c) => c.consumer_no === data.consumer_no);
  if (existing) {
    return res.status(400).json({ success: false, message: `Consumer ${data.consumer_no} already exists` });
  }

  const now = new Date().toISOString();
  const contractedLoad = data.contracted_load_kw !== undefined ? Number(data.contracted_load_kw) : 10.0;
  const load85 = data.load_85_percent_kw !== undefined ? Number(data.load_85_percent_kw) : Number((contractedLoad * 0.85).toFixed(4));

  const newConsumer = {
    id: dbData.consumers.length + 1,
    consumer_no: String(data.consumer_no),
    consumer_name: String(data.consumer_name),
    address: data.address || "",
    meter_no: String(data.meter_no),
    tariff_category: data.tariff_category || "LTDS-II",
    previous_reading: Number(data.previous_reading) || 0,
    energy_rate: Number(data.energy_rate) || 5.5,
    fixed_charge: Number(data.fixed_charge) || 100.0,
    electricity_duty_percent: Number(data.electricity_duty_percent) || 5.0,
    fppca_rate: Number(data.fppca_rate) || 0.25,
    mc_tax: Number(data.mc_tax) || 10.0,
    arrears: Number(data.arrears) || 0.0,
    contracted_load_kw: contractedLoad,
    recorded_load_kw: data.recorded_load_kw !== undefined ? Number(data.recorded_load_kw) : 0.0,
    load_85_percent_kw: load85,
    contract_demand_kva: data.contract_demand_kva !== undefined ? Number(data.contract_demand_kva) : 0.0,
    has_solar: Boolean(data.has_solar),
    avg_power_factor: data.avg_power_factor !== undefined ? Number(data.avg_power_factor) : 0.95,
    bp_no: data.bp_no || `BP-${data.consumer_no}`,
    feeder_code: data.feeder_code || "FDR-GEN-01",
    sub_division: data.sub_division || "SUB-DIV-01",
    book_group: data.book_group || "GRP-101",
    status: data.status || "ACTIVE",
    created_at: now,
    updated_at: now,
  };

  dbData.consumers.push(newConsumer);
  saveData();

  return res.status(201).json({
    success: true,
    message: "Consumer registered successfully",
    consumer: newConsumer,
  });
};

app.post("/api/consumer", handleCreateConsumer);
app.post("/consumer", handleCreateConsumer);

const handleUpdateConsumer = (req: express.Request, res: express.Response) => {
  const { consumer_no } = req.params;
  const consumer = dbData.consumers.find((c) => c.consumer_no === consumer_no);
  if (!consumer) {
    return res.status(404).json({ success: false, message: `Consumer not found: ${consumer_no}` });
  }

  Object.assign(consumer, req.body, { updated_at: new Date().toISOString() });
  if (req.body.contracted_load_kw !== undefined && req.body.load_85_percent_kw === undefined) {
    consumer.load_85_percent_kw = Number((Number(req.body.contracted_load_kw) * 0.85).toFixed(4));
  }
  saveData();

  return res.status(200).json({
    success: true,
    message: "Consumer updated successfully",
    consumer,
  });
};

app.put("/api/consumer/:consumer_no", handleUpdateConsumer);
app.put("/consumer/:consumer_no", handleUpdateConsumer);

const handleDeleteConsumer = (req: express.Request, res: express.Response) => {
  const { consumer_no } = req.params;
  const index = dbData.consumers.findIndex((c) => c.consumer_no === consumer_no);
  if (index === -1) {
    return res.status(404).json({ success: false, message: `Consumer not found: ${consumer_no}` });
  }

  dbData.consumers.splice(index, 1);
  saveData();

  return res.status(200).json({ success: true, message: "Consumer deleted successfully" });
};

app.delete("/api/consumer/:consumer_no", handleDeleteConsumer);
app.delete("/consumer/:consumer_no", handleDeleteConsumer);

// ---------------------------------------------------------
// 3. METER READING ENDPOINTS
// ---------------------------------------------------------

const handlePostMeterReading = (req: express.Request, res: express.Response) => {
  const { consumer_no, current_reading, reading_date, notes } = req.body || {};
  if (!consumer_no || current_reading === undefined) {
    return res.status(400).json({ success: false, message: "consumer_no and current_reading required" });
  }

  const consumer = dbData.consumers.find((c) => c.consumer_no === String(consumer_no));
  if (!consumer) {
    return res.status(404).json({ success: false, message: `Consumer not found: ${consumer_no}` });
  }

  const prev = consumer.previous_reading || 0;
  const curr = Number(current_reading);
  if (curr < prev) {
    return res.status(400).json({
      success: false,
      message: `Current reading (${curr}) cannot be less than previous reading (${prev})`,
    });
  }

  const units = curr - prev;
  const now = new Date().toISOString();

  const contractedLoad = req.body.contracted_load_kw !== undefined 
    ? Number(req.body.contracted_load_kw) 
    : (consumer.contracted_load_kw || 10.0);
  const recordedLoad = req.body.recorded_load_kw !== undefined 
    ? Number(req.body.recorded_load_kw) 
    : (consumer.recorded_load_kw || 0.0);
  const billingDays = req.body.billing_days !== undefined ? Number(req.body.billing_days) : 31;
  const fromDate = req.body.from_date || req.body.period_from;
  const toDate = req.body.to_date || req.body.period_to;

  // Compute detailed CPDL tariff line items for submitted consumption
  const tariffCalc = calculateCPDLDetailedTariff({
    rate_category: consumer.tariff_category || "LTDS-II",
    from_date: fromDate,
    to_date: toDate,
    billing_days: billingDays,
    total_consumption: units,
    contracted_load_kw: contractedLoad,
    recorded_load_kw: recordedLoad,
    fppa_percent: req.body.fppa_percent !== undefined ? Number(req.body.fppa_percent) : 0,
  });

  const readingRecord = {
    id: dbData.meter_readings.length + 1,
    consumer_no: String(consumer_no),
    previous_reading: prev,
    current_reading: curr,
    units_consumed: units,
    reading_date: reading_date || now.split("T")[0],
    period_from: fromDate || undefined,
    period_to: toDate || undefined,
    multiplier: req.body.multiplier !== undefined ? Number(req.body.multiplier) : 1.0,
    recorded_load_kw: recordedLoad,
    avg_power_factor: req.body.avg_power_factor !== undefined ? Number(req.body.avg_power_factor) : (consumer.avg_power_factor || 0.95),
    notes: notes || "Regular meter reading",
    created_at: now,
    tariff_calculation: tariffCalc,
  };

  consumer.previous_reading = curr;
  if (recordedLoad > 0) {
    consumer.recorded_load_kw = recordedLoad;
  }
  dbData.meter_readings.push(readingRecord);

  const targetCNo = String(consumer_no);
  const targetUNo = String(consumer.uid_no || consumer_no);
  (dbData.mr_consumer_mappings || []).forEach((m) => {
    if (String(m.consumer_no) === targetCNo || String(m.uid_no) === targetUNo || String(m.uid_no) === targetCNo) {
      m.billing_status = "COMPLETED";
      m.status = "COMPLETED";
      m.updated_at = now;
    }
  });
  (dbData.mr_assignments || []).forEach((a) => {
    if (String(a.consumer_no) === targetCNo || String(a.uid_no) === targetUNo || String(a.uid_no) === targetCNo) {
      a.billing_status = "COMPLETED";
      a.status = "COMPLETED";
      a.updated_at = now;
    }
  });

  saveData();

  return res.status(201).json({
    success: true,
    message: "Meter reading recorded successfully",
    reading: readingRecord,
  });
};

app.post("/api/meter-reading", handlePostMeterReading);
app.post("/meter-reading", handlePostMeterReading);

const handleGetMeterReadings = (req: express.Request, res: express.Response) => {
  const { consumer_no } = req.params;
  const readings = dbData.meter_readings.filter((r) => r.consumer_no === consumer_no);
  return res.status(200).json({ success: true, consumer_no, readings });
};

app.get("/api/meter-reading/:consumer_no", handleGetMeterReadings);
app.get("/meter-reading/:consumer_no", handleGetMeterReadings);

// ---------------------------------------------------------
// 4. BILLING & INVOICE ENDPOINTS
// ---------------------------------------------------------

const handleGenerateBill = (req: express.Request, res: express.Response) => {
  const { consumer_no, current_reading, billing_date, due_date } = req.body || {};
  if (!consumer_no) {
    return res.status(400).json({ success: false, message: "consumer_no is required" });
  }

  const consumer = dbData.consumers.find((c) => c.consumer_no === String(consumer_no));
  if (!consumer) {
    return res.status(404).json({ success: false, message: `Consumer not found: ${consumer_no}` });
  }

  const prev = consumer.previous_reading || 0;
  const curr = current_reading !== undefined ? Number(current_reading) : prev + 250;
  const units = curr - prev > 0 ? curr - prev : 250;

  const contractedLoad = req.body.contracted_load_kw !== undefined 
    ? Number(req.body.contracted_load_kw) 
    : (consumer.contracted_load_kw || 10.0);
  const recordedLoad = req.body.recorded_load_kw !== undefined 
    ? Number(req.body.recorded_load_kw) 
    : (consumer.recorded_load_kw || 0.0);
  const fromDate = req.body.from_date || billing_date;
  const toDate = req.body.to_date;
  const billingDays = req.body.billing_days !== undefined ? Number(req.body.billing_days) : 31;
  const fppaPercent = req.body.fppa_percent !== undefined ? Number(req.body.fppa_percent) : 0;

  // Detailed Line Item Tariff Calculator
  const detailedTariff = calculateCPDLDetailedTariff({
    rate_category: consumer.tariff_category || "LTDS-II",
    from_date: fromDate ? String(fromDate) : undefined,
    to_date: toDate ? String(toDate) : undefined,
    total_consumption: units,
    contracted_load_kw: contractedLoad,
    recorded_load_kw: recordedLoad,
    billing_days: billingDays,
    fppa_percent: fppaPercent,
  });

  const energyRate = consumer.energy_rate || 5.5;
  const energyCharge = detailedTariff.total_energy_charge_amount || (units * energyRate);
  const fixedCharge = detailedTariff.fixed_charge_amount || (consumer.fixed_charge || 100.0);
  const duty = detailedTariff.government_duty_amount || ((energyCharge * (consumer.electricity_duty_percent || 5.0)) / 100.0);
  const fppca = detailedTariff.fppa_amount || (units * (consumer.fppca_rate || 0.25));
  const mcTax = detailedTariff.municipal_charge_amount || (consumer.mc_tax || 10.0);
  const arrears = consumer.arrears || 0.0;

  const totalBill = Number((detailedTariff.subtotal_amount + arrears).toFixed(2));

  const now = new Date();
  const billSeq = String(dbData.bills.length + 1).padStart(6, "0");
  const billNumber = `CPDL${billSeq}`;
  const effectiveBillingDate = billing_date ? String(billing_date) : now.toISOString().split("T")[0];
  const effectiveDueDate = due_date ? String(due_date) : new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

  const billObj = {
    id: dbData.bills.length + 1,
    bill_number: billNumber,
    consumer_no: consumer.consumer_no,
    consumer_name: consumer.consumer_name,
    reading_date: effectiveBillingDate,
    from_date: detailedTariff.from_date,
    to_date: detailedTariff.to_date,
    billing_days: detailedTariff.billing_days,
    contracted_load_kw: detailedTariff.contracted_load_kw,
    recorded_load_kw: detailedTariff.recorded_load_kw,
    billing_load_kw: detailedTariff.billing_load_kw,
    previous_reading: prev,
    current_reading: curr,
    units_consumed: units,
    energy_charge: Number(energyCharge.toFixed(2)),
    fixed_charge: Number(fixedCharge.toFixed(2)),
    electricity_duty: Number(duty.toFixed(2)),
    fppca: Number(fppca.toFixed(2)),
    mc_tax: Number(mcTax.toFixed(2)),
    arrears: Number(arrears.toFixed(2)),
    subtotal_amount: detailedTariff.subtotal_amount,
    grand_total_net: detailedTariff.grand_total_net,
    total_bill: totalBill,
    due_date: effectiveDueDate,
    pdf_url: `generated_bills/${billNumber}.pdf`,
    created_at: now.toISOString(),
    detailed_tariff: detailedTariff,
  };

  const electricityBillObj = {
    id: dbData.electricity_bills.length + 1,
    utility_name: "Central Power Distribution Limited (CPDL)",
    document_type: "Electricity Bill",
    bill_month: now.toLocaleString("default", { month: "long" }) + " " + now.getFullYear(),
    bill_date: now.toISOString().split("T")[0],
    from_date: detailedTariff.from_date,
    to_date: detailedTariff.to_date,
    billing_days: detailedTariff.billing_days,
    slab_days: detailedTariff.slab_days,
    contracted_load_kw: detailedTariff.contracted_load_kw,
    recorded_load_kw: detailedTariff.recorded_load_kw,
    billing_load_kw: detailedTariff.billing_load_kw,
    consumer_name: consumer.consumer_name,
    consumer_no: consumer.consumer_no,
    bill_no: billNumber,
    tariff_category: consumer.tariff_category,
    meter_no: consumer.meter_no,
    prev_reading_kwh: prev,
    curr_reading_kwh: curr,
    units_import_kwh: units,
    energy_charges: Number(energyCharge.toFixed(2)),
    fixed_charges: Number(fixedCharge.toFixed(2)),
    electricity_duty: Number(duty.toFixed(2)),
    municipal_tax: Number(mcTax.toFixed(2)),
    fppca_adj: Number(fppca.toFixed(2)),
    subtotal_amount: detailedTariff.subtotal_amount,
    grand_total_net: detailedTariff.grand_total_net,
    total_charges: totalBill,
    current_bill: totalBill,
    arrears: Number(arrears.toFixed(2)),
    net_payable: totalBill,
    amount_within_due: totalBill,
    due_date_cash: effectiveDueDate,
    created_at: now.toISOString(),
  };

  consumer.previous_reading = curr;
  dbData.bills.push(billObj);
  dbData.electricity_bills.push(electricityBillObj);

  const targetCNo = String(consumer.consumer_no);
  const targetUNo = String(consumer.uid_no || consumer.consumer_no);
  (dbData.mr_consumer_mappings || []).forEach((m) => {
    if (String(m.consumer_no) === targetCNo || String(m.uid_no) === targetUNo || String(m.uid_no) === targetCNo) {
      m.billing_status = "COMPLETED";
      m.status = "COMPLETED";
      m.updated_at = now.toISOString();
    }
  });
  (dbData.mr_assignments || []).forEach((a) => {
    if (String(a.consumer_no) === targetCNo || String(a.uid_no) === targetUNo || String(a.uid_no) === targetCNo) {
      a.billing_status = "COMPLETED";
      a.status = "COMPLETED";
      a.updated_at = now.toISOString();
    }
  });

  saveData();

  return res.status(201).json({
    success: true,
    bill_number: billNumber,
    consumer_no: consumer.consumer_no,
    consumer_name: consumer.consumer_name,
    total_bill: totalBill,
    pdf_url: `generated_bills/${billNumber}.pdf`,
    bill_details: billObj,
    electricity_bill: electricityBillObj,
  });
};

app.post("/api/billing/generate", handleGenerateBill);
app.post("/billing/generate", handleGenerateBill);

const handleGetBillByNumber = (req: express.Request, res: express.Response) => {
  const { bill_number } = req.params;
  const bill = dbData.bills.find((b) => b.bill_number === bill_number);
  if (!bill) {
    return res.status(404).json({ success: false, message: `Bill not found: ${bill_number}` });
  }
  return res.status(200).json({ success: true, bill });
};

app.get("/api/billing/:bill_number", handleGetBillByNumber);
app.get("/billing/:bill_number", handleGetBillByNumber);

const handleGetBillsByConsumer = (req: express.Request, res: express.Response) => {
  const { consumer_no } = req.params;
  const bills = dbData.bills.filter((b) => b.consumer_no === consumer_no);
  return res.status(200).json({ success: true, consumer_no, bills });
};

app.get("/api/billing/consumer/:consumer_no", handleGetBillsByConsumer);
app.get("/billing/consumer/:consumer_no", handleGetBillsByConsumer);

const handleListElectricityBills = (req: express.Request, res: express.Response) => {
  const consumer_no = (req.query.consumer_no as string) || "";
  const bill_no = (req.query.bill_no as string) || "";
  const page = parseInt(req.query.page as string) || 1;
  const perPage = parseInt(req.query.per_page as string) || 20;

  let filtered = dbData.electricity_bills.filter((b) => {
    let matchC = !consumer_no || String(b.consumer_no) === consumer_no;
    let matchB = !bill_no || String(b.bill_no) === bill_no;
    return matchC && matchB;
  });

  const total = filtered.length;
  const startIndex = (page - 1) * perPage;
  const items = filtered.slice(startIndex, startIndex + perPage);

  return res.status(200).json({
    success: true,
    items,
    total,
    page,
    pages: Math.ceil(total / perPage) || 1,
    per_page: perPage,
  });
};

app.get("/api/billing/electricity-bill", handleListElectricityBills);
app.get("/billing/electricity-bill", handleListElectricityBills);

const handleCreateElectricityBill = (req: express.Request, res: express.Response) => {
  const data = req.body || {};
  const now = new Date().toISOString();
  const eb = {
    id: dbData.electricity_bills.length + 1,
    utility_name: data.utility_name || "Central Power Distribution Limited",
    consumer_name: data.consumer_name || "Valued Consumer",
    consumer_no: data.consumer_no || "3000027001",
    bill_no: data.bill_no || `CPDL${String(dbData.electricity_bills.length + 1).padStart(6, "0")}`,
    tariff_category: data.tariff_category || "LTDS-I",
    net_payable: Number(data.net_payable) || 500.0,
    created_at: now,
    ...data,
  };

  dbData.electricity_bills.push(eb);
  saveData();

  return res.status(201).json({
    success: true,
    message: "Electricity bill record created successfully",
    electricity_bill: eb,
  });
};

app.post("/api/billing/electricity-bill", handleCreateElectricityBill);
app.post("/billing/electricity-bill", handleCreateElectricityBill);

// ---------------------------------------------------------
// CPDL TARIFF DETAILED LINE ITEM CALCULATOR HELPER
// ---------------------------------------------------------

export function calculateCPDLDetailedTariff(params: {
  rate_category?: string;
  from_date?: string;
  to_date?: string;
  billing_days?: number;
  total_consumption: number;
  contracted_load_kw?: number;
  recorded_load_kw?: number;
  fppa_percent?: number;
  arrears?: number;
}) {
  let category = (params.rate_category || "LTDS-II").toUpperCase();

  // Compute billing days from dates if present
  let billingDays = params.billing_days || 30;
  if (params.from_date && params.to_date) {
    try {
      const dFrom = new Date(params.from_date);
      const dTo = new Date(params.to_date);
      if (!isNaN(dFrom.getTime()) && !isNaN(dTo.getTime())) {
        const diffMs = Math.abs(dTo.getTime() - dFrom.getTime());
        const days = Math.round(diffMs / (1000 * 60 * 60 * 24));
        if (days > 0) {
          billingDays = days;
        }
      }
    } catch (e) {
      // fallback to billingDays
    }
  }

  const totalConsumption = Math.max(0, Number(params.total_consumption) || 0);
  const contractedLoad = params.contracted_load_kw !== undefined && !isNaN(Number(params.contracted_load_kw)) ? Math.max(0, Number(params.contracted_load_kw)) : 0;

  // BPL norm check rollover from LTDS-I to LTDS-II
  let rolledOver = false;
  if ((category === "LTDS-I" || category === "LTDS-1") && (totalConsumption > 100 || contractedLoad > 0.25)) {
    category = "LTDS-II";
    rolledOver = true;
  }

  const slabDays = 30;
  const scaleFactor = billingDays / slabDays;
  const fProration = billingDays / (365 / 12);

  const load85 = Number((contractedLoad * 0.85).toFixed(3));
  const recordedLoad = params.recorded_load_kw !== undefined ? Number(params.recorded_load_kw) : 0;

  let fixedRate = 30;
  let dutyRate = 0.09;
  let municipalRate = 0.16;
  let qtyBasis: 'flat' | 'kW' | 'kVA' = 'kW';
  let slabConfigs: { maxUnits: number; rate: number; name: string }[] = [];

  if (category === "LTDS-I" || category === "LTDS-1") {
    fixedRate = 30;
    dutyRate = 0.09;
    municipalRate = 0.16;
    qtyBasis = 'flat';
    slabConfigs = [
      { maxUnits: Infinity, rate: 2.90, name: "Flat Energy Rate (LTDS-I)" },
    ];
  } else if (category === "LTDS-III") {
    fixedRate = 30;
    dutyRate = 0.09;
    municipalRate = 0.16;
    qtyBasis = 'kW';
    slabConfigs = [
      { maxUnits: 100, rate: 3.00, name: "Slab 1 (0-100 kWh)" },
      { maxUnits: 100, rate: 3.80, name: "Slab 2 (100-200 kWh)" },
      { maxUnits: 100, rate: 4.85, name: "Slab 3 (200-300 kWh)" },
      { maxUnits: 100, rate: 5.05, name: "Slab 4 (300-400 kWh)" },
      { maxUnits: Infinity, rate: 5.45, name: "Slab 5 (>400 kWh)" },
    ];
  } else if (category.includes("NDS")) {
    fixedRate = 120;
    dutyRate = 0.11;
    municipalRate = 0.16;
    qtyBasis = 'kVA';
    slabConfigs = [
      { maxUnits: 100, rate: 4.60, name: "Slab 1 (0-100 kVAh)" },
      { maxUnits: 100, rate: 4.80, name: "Slab 2 (100-200 kVAh)" },
      { maxUnits: Infinity, rate: 5.75, name: "Slab 3 (>200 kVAh)" },
    ];
  } else {
    // Default LTDS-II (Domestic Telescopic)
    fixedRate = 30;
    dutyRate = 0.09;
    municipalRate = 0.16;
    qtyBasis = 'kW';
    slabConfigs = [
      { maxUnits: 100, rate: 2.95, name: "Slab 1 (0.0 - 100.0 kWh)" },
      { maxUnits: 100, rate: 3.75, name: "Slab 2 (100.0 - 200.0 kWh)" },
      { maxUnits: 100, rate: 4.80, name: "Slab 3 (200.0 - 300.0 kWh)" },
      { maxUnits: 100, rate: 5.00, name: "Slab 4 (300.0 - 400.0 kWh)" },
      { maxUnits: Infinity, rate: 5.40, name: "Slab 5 (>400.0 kWh)" },
    ];
  }

  let billingLoad = 1.0;
  let fixedChargeAmount = 0.0;

  if (qtyBasis === 'flat') {
    billingLoad = 1.0;
    fixedChargeAmount = Number((fixedRate * 1 * fProration).toFixed(2));
  } else {
    billingLoad = Math.max(recordedLoad, load85);
    fixedChargeAmount = Number((fixedRate * billingLoad * fProration).toFixed(2));
  }

  let remaining = totalConsumption;
  const lineItems: any[] = [
    {
      line_item: "Fixed Charge (ZFC)",
      billing_quantity: Number(billingLoad.toFixed(3)),
      rate: fixedRate,
      amount: fixedChargeAmount,
    },
  ];

  let totalEnergyCharge = 0;

  for (const slab of slabConfigs) {
    if (remaining <= 0 && slab.maxUnits !== Infinity) {
      lineItems.push({
        line_item: slab.name,
        billing_quantity: 0,
        rate: slab.rate,
        amount: 0,
      });
      continue;
    }

    const slabMaxScaled = slab.maxUnits === Infinity ? remaining : Number((slab.maxUnits * scaleFactor).toFixed(2));
    const qty = Math.min(remaining, slabMaxScaled);
    remaining = Math.max(0, remaining - qty);

    const amt = Number((qty * slab.rate).toFixed(2));
    totalEnergyCharge = Number((totalEnergyCharge + amt).toFixed(2));

    lineItems.push({
      line_item: slab.name,
      billing_quantity: Number(qty.toFixed(2)),
      rate: slab.rate,
      amount: amt,
    });
  }

  lineItems.push({
    line_item: "Total Energy Charges",
    billing_quantity: totalConsumption,
    rate: "-",
    amount: totalEnergyCharge,
  });

  const ecPlusFc = Number((totalEnergyCharge + fixedChargeAmount).toFixed(2));
  const fppaPct = params.fppa_percent !== undefined ? Number(params.fppa_percent) : -5.77;
  const fppaAmount = Number(((fppaPct / 100.0) * ecPlusFc).toFixed(2));

  if (fppaPct !== 0) {
    lineItems.push({
      line_item: "FPPA / FPPCA (ZFPPA)",
      billing_quantity: `${fppaPct}%*(EC+FC)`,
      rate: `${fppaPct}%`,
      amount: fppaAmount,
      note: "Fuel & Power Purchase Cost Adjustment",
    });
  } else {
    lineItems.push({
      line_item: "FPPA / FPPCA (ZFPPA)",
      billing_quantity: 0,
      rate: 0,
      amount: 0,
    });
  }

  const dutyAmount = Number((totalConsumption * dutyRate).toFixed(2));
  lineItems.push({
    line_item: "Government Duty (ZGD)",
    billing_quantity: totalConsumption,
    rate: dutyRate,
    amount: dutyAmount,
  });

  const municipalAmount = Number((totalConsumption * municipalRate).toFixed(2));
  lineItems.push({
    line_item: "Municipal Charge (ZMCT)",
    billing_quantity: totalConsumption,
    rate: municipalRate,
    amount: municipalAmount,
  });

  const unroundedTotal = fixedChargeAmount + totalEnergyCharge + fppaAmount + dutyAmount + municipalAmount;
  const grandTotalNet = Math.round(unroundedTotal);
  const otherChargesAmount = Number((grandTotalNet - unroundedTotal).toFixed(2));

  lineItems.push({
    line_item: "Other Charges / Rounding",
    billing_quantity: 1,
    rate: otherChargesAmount,
    amount: otherChargesAmount,
  });

  const arrears = params.arrears !== undefined ? Number(params.arrears) : 0;
  const netPayable = Math.round(grandTotalNet + arrears);
  const dpsAmount = 10.00;
  const amountAfterDue = netPayable + dpsAmount;

  return {
    title: "CPDL FY 2026-27 Tariff – Detailed Line Item Calculator",
    rate_category: category,
    from_date: params.from_date || "30-06-2026",
    to_date: params.to_date || "30-07-2026",
    billing_days: billingDays,
    slab_days: slabDays,
    total_consumption: totalConsumption,
    contracted_load_kw: contractedLoad,
    load_85_percent_kw: load85,
    recorded_load_kw: recordedLoad,
    billing_load_kw: billingLoad,
    line_items: lineItems,
    fixed_charge_amount: fixedChargeAmount,
    total_energy_charge_amount: totalEnergyCharge,
    fppa_amount: fppaAmount,
    government_duty_amount: dutyAmount,
    municipal_charge_amount: municipalAmount,
    other_charges_amount: otherChargesAmount,
    subtotal_amount: grandTotalNet,
    grand_total_net: grandTotalNet,
    current_bill: grandTotalNet,
    arrears: arrears,
    net_payable: netPayable,
    dps_amount: dpsAmount,
    amount_after_due: amountAfterDue,
  };
}

const handleCalculateTariff = (req: express.Request, res: express.Response) => {
  const data = req.method === "POST" ? req.body : req.query;
  const total_consumption = data.total_consumption !== undefined ? Number(data.total_consumption) : (data.consumption !== undefined ? Number(data.consumption) : 1684);
  const contracted_load_kw = data.contracted_load_kw !== undefined ? Number(data.contracted_load_kw) : (data.load_kw !== undefined ? Number(data.load_kw) : 13);
  const recorded_load_kw = data.recorded_load_kw !== undefined ? Number(data.recorded_load_kw) : 0;
  const from_date = (data.from_date as string) || undefined;
  const to_date = (data.to_date as string) || undefined;
  const billing_days = data.billing_days !== undefined ? Number(data.billing_days) : undefined;
  const rate_category = (data.rate_category as string) || "LTDS-II";
  const fppa_percent = data.fppa_percent !== undefined ? Number(data.fppa_percent) : 0;

  const result = calculateCPDLDetailedTariff({
    rate_category,
    from_date,
    to_date,
    billing_days,
    total_consumption,
    contracted_load_kw,
    recorded_load_kw,
    fppa_percent,
  });

  return res.status(200).json({
    success: true,
    calculator: result,
  });
};

app.post("/api/billing/calculator", handleCalculateTariff);
app.post("/billing/calculator", handleCalculateTariff);
app.get("/api/billing/calculator", handleCalculateTariff);
app.get("/billing/calculator", handleCalculateTariff);

// Spot Bill Calculation & Excel Export Endpoints
const handleSpotBill = (req: express.Request, res: express.Response) => {
  const input = req.method === "POST" ? req.body : req.query;
  const result = computeSpotBill(input);
  return res.status(200).json({
    success: true,
    message: "Spot bill computed successfully according to CPDL billing engine rules",
    result,
  });
};

const handleSpotBillExcel = async (req: express.Request, res: express.Response) => {
  try {
    const input = req.method === "POST" ? req.body : req.query;
    const excelBuffer = await createSpotBillExcelWorkbook(input);
    const filename = `Spot_Bill_Calculation_${(input.consumer_name || "MALA").toString().replace(/\s+/g, "_")}.xlsx`;

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.status(200).send(excelBuffer);
  } catch (err: any) {
    console.error("Error generating Spot Bill Excel:", err);
    return res.status(500).json({ success: false, message: "Error generating Excel workbook", error: err.message });
  }
};

app.post("/api/billing/spot-bill", handleSpotBill);
app.get("/api/billing/spot-bill", handleSpotBill);
app.post("/billing/spot-bill", handleSpotBill);
app.get("/billing/spot-bill", handleSpotBill);

app.post("/api/billing/spot-bill/excel", handleSpotBillExcel);
app.get("/api/billing/spot-bill/excel", handleSpotBillExcel);
app.post("/billing/spot-bill/excel", handleSpotBillExcel);
app.get("/billing/spot-bill/excel", handleSpotBillExcel);

// Ensure generated_bills directory exists and pre-populate sample PDFs on start
const GENERATED_BILLS_DIR = path.join(process.cwd(), "generated_bills");
generateAndSaveSamplePDFs(GENERATED_BILLS_DIR).catch((err) =>
  console.error("Error generating initial sample PDFs:", err)
);

const handleDownloadPDFSample = (req: express.Request, res: express.Response) => {
  const sampleId = req.params.sampleId || "1";
  let filename = "CPDL_Spot_Bill_LTDS-I_Sample1.pdf";
  if (sampleId === "2") filename = "CPDL_Spot_Bill_LTDS-II_Sample2.pdf";
  if (sampleId === "3") filename = "CPDL_Spot_Bill_NDS-I_Sample3.pdf";

  const filePath = path.join(GENERATED_BILLS_DIR, filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, message: `PDF File ${filename} not found` });
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
  return res.sendFile(filePath);
};

const handleGenerateCustomPDFBill = async (req: express.Request, res: express.Response) => {
  try {
    const input = req.method === "POST" ? req.body : req.query;
    const computed = computeSpotBill(input);

    const pdfData: PDFBillData = {
      bill_number: computed.sections.A_utility_header.bill_no,
      bill_month: computed.sections.A_utility_header.bill_month,
      bill_date: computed.sections.A_utility_header.bill_date,
      due_date: computed.sections.H_totals_arrears_payable.due_date_online,
      consumer_no: computed.sections.B_consumer_identifiers.ca_no,
      consumer_name: computed.sections.B_consumer_identifiers.consumer_name,
      tariff_category: computed.sections.C_connection_premise.tariff_category,
      address: computed.sections.B_consumer_identifiers.billing_address,
      meter_no: computed.sections.D_meter_box.meter_no,
      sanctioned_load: computed.sections.C_connection_premise.sanctioned_load_kw,
      prev_reading_date: computed.sections.E_reading_consumption.previous_reading_date,
      curr_reading_date: computed.sections.E_reading_consumption.present_reading_date,
      days_billed: computed.sections.E_reading_consumption.days_billed,
      prev_reading: computed.sections.E_reading_consumption.prev_reading_kwh,
      curr_reading: computed.sections.E_reading_consumption.present_reading_kwh,
      units_consumed: computed.sections.E_reading_consumption.net_consumption,
      charges: [
        { name: "Fixed Charges (ZFC)", amount: parseFloat(computed.sections.F_charges.fixed_charges) },
        { name: "Energy Charges (ZEC)", amount: parseFloat(computed.sections.F_charges.consumption_charges) },
        { name: "Municipal Tax (ZMCT)", amount: parseFloat(computed.sections.F_charges.mc_tax) },
        { name: "Electricity Duty (ZGD)", amount: parseFloat(computed.sections.F_charges.electricity_duty) },
        { name: "Other Charges", amount: parseFloat(computed.sections.F_charges.other_charges) },
      ],
      total_charges: parseFloat(computed.sections.F_charges.total_charges),
      rebates: [
        { name: "FPPCA Adjustment", amount: parseFloat(computed.sections.G_rebates.adj_pre_bill_fppca) },
        { name: "ACD Security Interest Credit", amount: parseFloat(computed.sections.G_rebates.acd_interest) },
      ],
      total_rebates: parseFloat(computed.sections.G_rebates.total_rebates),
      current_bill_net: parseFloat(computed.sections.H_totals_arrears_payable.current_bill_net),
      arrears: parseFloat(computed.sections.H_totals_arrears_payable.arrears_previous_balance),
      net_amount_payable: parseFloat(computed.sections.H_totals_arrears_payable.net_amount_payable),
      dps_amount: parseFloat(computed.sections.H_totals_arrears_payable.delayed_payment_surcharge_dps),
      amount_after_due_date: parseFloat(computed.sections.H_totals_arrears_payable.amount_after_due_date),
    };

    const pdfBuf = await generateBillPDFBuffer(pdfData);
    const filename = `CPDL_Bill_${pdfData.consumer_name.replace(/\s+/g, "_")}_${pdfData.bill_number}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
    return res.status(200).send(pdfBuf);
  } catch (err: any) {
    console.error("Error generating custom PDF bill:", err);
    return res.status(500).json({ success: false, message: "Error generating PDF bill", error: err.message });
  }
};

app.get("/api/billing/pdf/sample/:sampleId", handleDownloadPDFSample);
app.get("/billing/pdf/sample/:sampleId", handleDownloadPDFSample);

app.post("/api/billing/pdf/generate", handleGenerateCustomPDFBill);
app.get("/api/billing/pdf/generate", handleGenerateCustomPDFBill);
app.post("/billing/pdf/generate", handleGenerateCustomPDFBill);
app.get("/billing/pdf/generate", handleGenerateCustomPDFBill);

const handleGetElectricityBillById = (req: express.Request, res: express.Response) => {
  const id = parseInt(req.params.id);
  const eb = dbData.electricity_bills.find((b) => b.id === id);
  if (!eb) {
    return res.status(404).json({ success: false, message: `Electricity bill not found with ID ${id}` });
  }
  return res.status(200).json({ success: true, electricity_bill: eb });
};

app.get("/api/billing/electricity-bill/:id", handleGetElectricityBillById);
app.get("/billing/electricity-bill/:id", handleGetElectricityBillById);

// ---------------------------------------------------------
// 4.5 METER READER ASSIGNMENT ENDPOINTS
// ---------------------------------------------------------

const handleCreateMRAssignment = (req: express.Request, res: express.Response) => {
  const { mr_id, consumer_no, uid_no, route_code, sequence_order, status } = req.body || {};
  if (!mr_id || (!consumer_no && !uid_no)) {
    return res.status(400).json({ success: false, message: "mr_id and consumer_no or uid_no required" });
  }

  const strMrId = String(mr_id);
  const numMrId = Number(mr_id);

  const mrObj = (dbData.meter_readers || []).find(m => m.mr_id === strMrId || m.mr_name === strMrId)
    || (dbData.users || []).find(u => u.id === numMrId || u.username === strMrId);

  const consumer = (dbData.consumers || []).find(
    (c) => (consumer_no && c.consumer_no === String(consumer_no)) || (uid_no && c.uid_no === String(uid_no))
  );

  if (!consumer) {
    return res.status(404).json({ success: false, message: `Consumer ${consumer_no || uid_no} not found` });
  }

  if (!dbData.mr_consumer_mappings) dbData.mr_consumer_mappings = [];
  if (!dbData.mr_assignments) dbData.mr_assignments = [];

  const now = new Date().toISOString();
  const effectiveMrId = mrObj && ("mr_id" in mrObj) ? mrObj.mr_id : strMrId;

  let existingMapping = dbData.mr_consumer_mappings.find(
    (m) => String(m.mr_id) === String(effectiveMrId) && (m.uid_no === consumer.uid_no || m.consumer_no === consumer.consumer_no)
  );

  if (existingMapping) {
    existingMapping.is_active = status !== "INACTIVE";
    existingMapping.status = status || "ACTIVE";
    existingMapping.route_code = route_code || existingMapping.route_code || "ROUTE-01";
    existingMapping.sequence_order = Number(sequence_order) || existingMapping.sequence_order || 1;
    existingMapping.updated_at = now;
  } else {
    existingMapping = {
      mapping_id: dbData.mr_consumer_mappings.length + 1,
      mr_id: effectiveMrId,
      uid_no: consumer.uid_no || consumer.consumer_no,
      assigned_at: now,
      is_active: true,
      id: dbData.mr_consumer_mappings.length + 1,
      consumer_no: consumer.consumer_no,
      consumer_name: consumer.consumer_name,
      address: consumer.address,
      meter_no: consumer.meter_no,
      tariff_category: consumer.tariff_category,
      assigned_date: now.split("T")[0],
      route_code: route_code || "ROUTE-01",
      sequence_order: Number(sequence_order) || 1,
      status: status || "ACTIVE",
      created_at: now,
      updated_at: now,
    };
    dbData.mr_consumer_mappings.push(existingMapping);
  }

  saveData();

  return res.status(201).json({
    success: true,
    message: "Consumer successfully assigned to Meter Reader",
    assignment: existingMapping,
  });
};

app.post("/api/mr-assignment", handleCreateMRAssignment);
app.post("/mr-assignment", handleCreateMRAssignment);

const handleBulkAssignMR = (req: express.Request, res: express.Response) => {
  const { mr_id, consumer_nos, uids, route_code } = req.body || {};
  if (!mr_id || (!consumer_nos && !uids)) {
    return res.status(400).json({ success: false, message: "mr_id and consumer_nos or uids array required" });
  }

  const strMrId = String(mr_id);
  const numMrId = Number(mr_id);
  const mrObj = (dbData.meter_readers || []).find(m => m.mr_id === strMrId || m.mr_name === strMrId)
    || (dbData.users || []).find(u => u.id === numMrId || u.username === strMrId);

  const effectiveMrId = mrObj && ("mr_id" in mrObj) ? mrObj.mr_id : strMrId;
  const itemsToAssign = consumer_nos || uids || [];

  if (!dbData.mr_consumer_mappings) dbData.mr_consumer_mappings = [];

  const now = new Date().toISOString();
  const created: any[] = [];

  itemsToAssign.forEach((itemVal: string, idx: number) => {
    const consumer = (dbData.consumers || []).find(
      (c) => c.consumer_no === String(itemVal) || c.uid_no === String(itemVal)
    );
    if (!consumer) return;

    let existing = dbData.mr_consumer_mappings.find(
      (m) => String(m.mr_id) === String(effectiveMrId) && (m.uid_no === consumer.uid_no || m.consumer_no === consumer.consumer_no)
    );

    if (existing) {
      existing.is_active = true;
      existing.status = "ACTIVE";
      existing.route_code = route_code || "ROUTE-01";
      existing.sequence_order = idx + 1;
      existing.updated_at = now;
      created.push(existing);
    } else {
      const mapping = {
        mapping_id: dbData.mr_consumer_mappings.length + 1,
        mr_id: effectiveMrId,
        uid_no: consumer.uid_no || consumer.consumer_no,
        assigned_at: now,
        is_active: true,
        id: dbData.mr_consumer_mappings.length + 1,
        consumer_no: consumer.consumer_no,
        consumer_name: consumer.consumer_name,
        address: consumer.address,
        meter_no: consumer.meter_no,
        tariff_category: consumer.tariff_category,
        assigned_date: now.split("T")[0],
        route_code: route_code || "ROUTE-01",
        sequence_order: idx + 1,
        status: "ACTIVE",
        created_at: now,
        updated_at: now,
      };
      dbData.mr_consumer_mappings.push(mapping);
      created.push(mapping);
    }
  });

  saveData();

  return res.status(200).json({
    success: true,
    message: `Successfully mapped ${created.length} consumers to Meter Reader ${effectiveMrId}`,
    assignments: created,
  });
};

app.post("/api/mr-assignment/bulk-assign", handleBulkAssignMR);
app.post("/mr-assignment/bulk-assign", handleBulkAssignMR);

function normalizeMrStr(val: any): string {
  if (!val) return "";
  let s = String(val).trim().toLowerCase();
  if (s.includes("@")) s = s.split("@")[0];
  return s.replace(/_/g, " ").replace(/-/g, " ").replace(/\s+/g, " ");
}

function matchesMrId(mMrId: any, targetMrId: any, usersList: any[] = [], mrReadersList: any[] = []): boolean {
  if (!mMrId || !targetMrId) return false;
  const strM = String(mMrId).trim();
  const strT = String(targetMrId).trim();
  if (strM === strT || strM.toLowerCase() === strT.toLowerCase()) return true;

  const normM = normalizeMrStr(strM);
  const normT = normalizeMrStr(strT);
  if (normM === normT && normM.length > 0) return true;

  const user = usersList.find(u => String(u.id) === strT || u.username === strT || (u.email && u.email.split("@")[0] === strT));
  if (user) {
    if (String(user.id) === strM) return true;
    if (normalizeMrStr(user.username) === normM) return true;
  }

  const mr = mrReadersList.find(m => String(m.mr_id) === strT || m.mr_name === strT);
  if (mr) {
    if (String(mr.mr_id) === strM) return true;
    if (normalizeMrStr(mr.mr_name) === normM) return true;
  }

  return false;
}

const handleListMRAssignments = (req: express.Request, res: express.Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const perPage = parseInt(req.query.per_page as string) || 20;
  const mr_id = req.query.mr_id ? String(req.query.mr_id) : null;
  const consumer_no = (req.query.consumer_no as string) || (req.query.uid_no as string) || "";
  const status = (req.query.status as string) || "";

  if (!dbData.mr_consumer_mappings) dbData.mr_consumer_mappings = [];
  if (!dbData.mr_assignments) dbData.mr_assignments = [];

  // Combine mr_consumer_mappings and mr_assignments
  const combinedMap = new Map<string, any>();

  dbData.mr_consumer_mappings.forEach((m) => {
    const key = `${m.mr_id}-${m.uid_no || m.consumer_no}`;
    combinedMap.set(key, m);
  });

  dbData.mr_assignments.forEach((a) => {
    const key = `${a.mr_id}-${a.consumer_no}`;
    if (!combinedMap.has(key)) {
      combinedMap.set(key, a);
    }
  });

  let allItems = Array.from(combinedMap.values()).map((a) => {
    const consumer = (dbData.consumers || []).find((c) => c.consumer_no === a.consumer_no || c.uid_no === a.uid_no);
    const cNo = consumer?.consumer_no || a.consumer_no || a.uid_no;
    const uNo = consumer?.uid_no || a.uid_no || a.consumer_no;
    const hasBill = (dbData.bills || []).some((b: any) => String(b.consumer_no) === String(cNo) || String(b.consumer_no) === String(uNo))
      || (dbData.electricity_bills || []).some((b: any) => String(b.consumer_no) === String(cNo) || String(b.consumer_no) === String(uNo))
      || (dbData.meter_readings || []).some((r: any) => String(r.consumer_no) === String(cNo) || String(r.consumer_no) === String(uNo));
    const bStatus = a.billing_status || (hasBill || a.status === "COMPLETED" ? "COMPLETED" : "PENDING");
    const hNo = consumer?.house_no || a.house_no || (consumer?.address ? (consumer.address.match(/\b\d+[\/\-a-zA-Z0-9]*/)?.[0] || "") : "");

    return {
      ...a,
      consumer_no: consumer?.consumer_no || a.consumer_no,
      consumer_name: consumer?.consumer_name || a.consumer_name,
      address: consumer?.address || a.address,
      house_no: hNo,
      meter_no: consumer?.meter_no || a.meter_no,
      tariff_category: consumer?.tariff_category || a.tariff_category,
      category: consumer?.category,
      uid_no: consumer?.uid_no || a.uid_no,
      installation_number: consumer?.installation_number,
      meter_code: consumer?.meter_code,
      group_code: consumer?.group_code,
      bill_cycle: consumer?.bill_cycle,
      status: bStatus === "COMPLETED" ? "COMPLETED" : (a.status || (a.is_active !== false ? "ACTIVE" : "INACTIVE")),
      billing_status: bStatus,
    };
  });

  let filtered = allItems.filter((a) => {
    let matchMR = !mr_id || matchesMrId(a.mr_id, mr_id, dbData.users, dbData.meter_readers);
    let matchC = !consumer_no || a.consumer_no === consumer_no || a.uid_no === consumer_no;
    let matchS = !status || a.status === status;
    return matchMR && matchC && matchS;
  });

  const total = filtered.length;
  const startIndex = (page - 1) * perPage;
  const items = filtered.slice(startIndex, startIndex + perPage);

  return res.status(200).json({
    success: true,
    items,
    total,
    page,
    pages: Math.ceil(total / perPage) || 1,
    per_page: perPage,
  });
};

app.get("/api/mr-assignment", handleListMRAssignments);
app.get("/mr-assignment", handleListMRAssignments);

const handleGetAssignedByMR = (req: express.Request, res: express.Response) => {
  const rawMrId = req.params.mr_id;
  const numMrId = Number(rawMrId);

  const mrReaderObj = (dbData.meter_readers || []).find(
    (m) => matchesMrId(m.mr_id, rawMrId, dbData.users, dbData.meter_readers) || m.mr_name === rawMrId
  );
  const userObj = (dbData.users || []).find(
    (u) => u.id === numMrId || u.username === rawMrId || matchesMrId(u.username, rawMrId, dbData.users, dbData.meter_readers)
  );

  const mrName = mrReaderObj?.mr_name || mrReaderObj?.mr_id || userObj?.username || rawMrId;

  const mappings = (dbData.mr_consumer_mappings || []).filter(
    (m) => matchesMrId(m.mr_id, rawMrId, dbData.users, dbData.meter_readers)
  );

  const legacyAssignments = (dbData.mr_assignments || []).filter(
    (a) => matchesMrId(a.mr_id, rawMrId, dbData.users, dbData.meter_readers)
  );

  const assignedMap = new Map<string, any>();

  mappings.forEach((m) => {
    const key = m.uid_no || m.consumer_no;
    assignedMap.set(key, m);
  });

  legacyAssignments.forEach((a) => {
    const key = a.consumer_no;
    if (!assignedMap.has(key)) {
      assignedMap.set(key, a);
    }
  });

  const assignmentsList = Array.from(assignedMap.values()).map((item) => {
    const consumer = (dbData.consumers || []).find(
      (c) => (item.uid_no && c.uid_no === item.uid_no) || (item.consumer_no && c.consumer_no === item.consumer_no)
    );
    const cNo = consumer?.consumer_no || item.consumer_no || item.uid_no;
    const uNo = consumer?.uid_no || item.uid_no || item.consumer_no;
    const hasBill = (dbData.bills || []).some((b: any) => String(b.consumer_no) === String(cNo) || String(b.consumer_no) === String(uNo))
      || (dbData.electricity_bills || []).some((b: any) => String(b.consumer_no) === String(cNo) || String(b.consumer_no) === String(uNo))
      || (dbData.meter_readings || []).some((r: any) => String(r.consumer_no) === String(cNo) || String(r.consumer_no) === String(uNo));
    const bStatus = item.billing_status || (hasBill || item.status === "COMPLETED" ? "COMPLETED" : "PENDING");
    const hNo = consumer?.house_no || item.house_no || (consumer?.address ? (consumer.address.match(/\b\d+[\/\-a-zA-Z0-9]*/)?.[0] || "") : "");

    return {
      mapping_id: item.mapping_id || item.id,
      id: item.id || item.mapping_id,
      mr_id: item.mr_id,
      uid_no: consumer?.uid_no || item.uid_no || "410PL100120S",
      consumer_no: consumer?.consumer_no || item.consumer_no,
      consumer_name: consumer?.consumer_name || item.consumer_name,
      address: consumer?.address || item.address,
      house_no: hNo,
      meter_no: consumer?.meter_no || item.meter_no,
      tariff_category: consumer?.tariff_category || item.tariff_category,
      category: consumer?.category || consumer?.tariff_category,
      installation_number: consumer?.installation_number || "INST-99201",
      meter_code: consumer?.meter_code || "MC-01",
      group_code: consumer?.group_code || "GRP-101",
      group_ledger: consumer?.group_ledger || "GL-501",
      bill_cycle: consumer?.bill_cycle || "C7",
      kvah_flag: consumer?.kvah_flag || "N",
      bill_flag: consumer?.bill_flag || "REG",
      ledger: consumer?.ledger || "LDG-01",
      mobile_no: consumer?.mobile_no || "",
      longitude: consumer?.longitude,
      latitude: consumer?.latitude,
      geolocation: consumer?.geolocation,
      office_id: consumer?.office_id,
      assigned_date: item.assigned_date || item.assigned_at?.split("T")[0] || new Date().toISOString().split("T")[0],
      assigned_at: item.assigned_at || item.created_at || new Date().toISOString(),
      route_code: item.route_code || "ROUTE-01",
      sequence_order: item.sequence_order || 1,
      status: bStatus === "COMPLETED" ? "COMPLETED" : (item.status || (item.is_active !== false ? "ACTIVE" : "INACTIVE")),
      billing_status: bStatus,
      is_active: item.is_active !== false && item.status !== "INACTIVE",
    };
  });

  return res.status(200).json({
    success: true,
    mr_id: rawMrId,
    mr_name: mrName,
    total_assigned: assignmentsList.length,
    assignments: assignmentsList,
  });
};

app.get("/api/mr-assignment/mr/:mr_id", handleGetAssignedByMR);
app.get("/mr-assignment/mr/:mr_id", handleGetAssignedByMR);

const handleGetAssignedByConsumer = (req: express.Request, res: express.Response) => {
  const consumer_no = req.params.consumer_no;

  const mappings = (dbData.mr_consumer_mappings || []).filter(
    (m) => m.consumer_no === consumer_no || m.uid_no === consumer_no
  );
  const legacyAssignments = (dbData.mr_assignments || []).filter(
    (a) => a.consumer_no === consumer_no
  );

  const combined = [...mappings, ...legacyAssignments];

  return res.status(200).json({
    success: true,
    consumer_no,
    assignments: combined,
  });
};

app.get("/api/mr-assignment/consumer/:consumer_no", handleGetAssignedByConsumer);
app.get("/mr-assignment/consumer/:consumer_no", handleGetAssignedByConsumer);

// ---------------------------------------------------------
// METER READER MASTER ENDPOINTS
// ---------------------------------------------------------

function getMeterReadersList(reqQuery: any) {
  const page = parseInt(reqQuery.page as string) || 1;
  const perPage = parseInt(reqQuery.per_page as string) || 20;
  const search = String(reqQuery.search || reqQuery.q || "").trim().toLowerCase();
  const searchField = String(reqQuery.search_field || "any").trim().toLowerCase();
  const agencyFilter = reqQuery.agency ? String(reqQuery.agency).trim().toLowerCase() : null;
  const roleFilter = reqQuery.role ? String(reqQuery.role).trim().toUpperCase() : null;
  const statusFilter = reqQuery.status ? String(reqQuery.status).trim().toUpperCase() : null;

  const readersMap = new Map<string, any>();

  // 1. From dbData.meter_readers
  (dbData.meter_readers || []).forEach((r) => {
    const key = String(r.mr_id).trim();
    readersMap.set(key, {
      reader_id: r.mr_id,
      reader_name: r.mr_name || r.mr_id,
      user_name: (r as any).user_name || r.mr_id.toLowerCase().replace(/\s+/g, "."),
      mobile: r.mr_mobile || (r as any).mobile || "9876543210",
      email: (r as any).email || `${r.mr_id.toLowerCase().replace(/\s+/g, ".")}@sujanix.com`,
      agency: (r as any).agency || "Sujanix",
      role: (r as any).role || "METER_READER",
      status: (r as any).status || "ACTIVE",
      billing_frequency: (r as any).billing_frequency || "BIMONTHLY",
      bill_cycle: (r as any).bill_cycle || "C7",
      division: (r as any).division || "1",
      subdivision: (r as any).subdivision || "1",
      group_code: (r as any).group_code || "Group-1",
      ledgers: (r as any).ledgers || ["2248", "2249"],
    });
  });

  // 2. From dbData.users
  (dbData.users || []).forEach((u) => {
    if (u.role === "METER_READER" || u.role === "BILL_DISTRIBUTOR" || u.role === "SUPERVISOR") {
      const displayName = u.username.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
      const key = displayName.toUpperCase();
      if (!readersMap.has(key) && !readersMap.has(u.username)) {
        readersMap.set(key, {
          reader_id: displayName,
          reader_name: displayName,
          user_name: u.username,
          mobile: "9876543210",
          email: u.email,
          agency: "Sujanix",
          role: u.role === "BILL_DISTRIBUTOR" ? "BILL_DISTRIBUTOR" : "METER_READER",
          status: u.is_active !== false ? "ACTIVE" : "INACTIVE",
          billing_frequency: "BIMONTHLY",
          bill_cycle: "C7",
          division: "1",
          subdivision: "1",
          group_code: "Group-1",
          ledgers: ["2248", "2249"],
        });
      }
    }
  });

  // 3. From distinct mr_ids in mr_consumer_mappings
  (dbData.mr_consumer_mappings || []).forEach((m) => {
    if (m.mr_id) {
      const key = String(m.mr_id).trim();
      if (!readersMap.has(key)) {
        readersMap.set(key, {
          reader_id: key,
          reader_name: key,
          user_name: key.toLowerCase().replace(/\s+/g, "."),
          mobile: "9876543210",
          email: `${key.toLowerCase().replace(/\s+/g, ".")}@sujanix.com`,
          agency: "Sujanix",
          role: "METER_READER",
          status: "ACTIVE",
          billing_frequency: "BIMONTHLY",
          bill_cycle: "C7",
          division: "1",
          subdivision: "1",
          group_code: "Group-1",
          ledgers: ["2248"],
        });
      }
    }
  });

  // Default fallback readers
  const defaultReaders = [
    { reader_id: "DEEPAK SINGH", reader_name: "Deepak Singh", user_name: "deepak.singh", agency: "Sujanix" },
    { reader_id: "RAJINDER KAUR BD", reader_name: "Rajinder Kaur", user_name: "rajinder_kaur_bd", agency: "Sujanix" },
    { reader_id: "SANDEEP KUMAR", reader_name: "Sandeep Kumar", user_name: "sandeep_kumar", agency: "Sujanix" },
    { reader_id: "NAVDEEP SINGH", reader_name: "Navdeep Singh", user_name: "navdeep_singh", agency: "Sujanix" },
    { reader_id: "ANNU CHAUHAN", reader_name: "Annu Chauhan", user_name: "annu_chauhan", agency: "Fusion" },
    { reader_id: "PREM CHAND", reader_name: "Prem Chand", user_name: "prem_chand", agency: "Fusion" },
  ];

  defaultReaders.forEach((dr) => {
    if (!readersMap.has(dr.reader_id)) {
      readersMap.set(dr.reader_id, {
        reader_id: dr.reader_id,
        reader_name: dr.reader_name,
        user_name: dr.user_name,
        mobile: "9876543210",
        email: `${dr.user_name}@sujanix.com`,
        agency: dr.agency,
        role: "METER_READER",
        status: "ACTIVE",
        billing_frequency: "BIMONTHLY",
        bill_cycle: "C7",
        division: "1",
        subdivision: "1",
        group_code: "Group-1",
        ledgers: ["2248", "2249"],
      });
    }
  });

  // Compute live active consumer count & assigned ledgers
  const allReaders = Array.from(readersMap.values()).map((r) => {
    const assignedConsumerMappings = (dbData.mr_consumer_mappings || []).filter(
      (m) => matchesMrId(m.mr_id, r.reader_id, dbData.users, dbData.meter_readers) && m.is_active !== false && m.status !== "INACTIVE"
    );
    const assignedConsumerNos = new Set<string>();
    const ledgersSet = new Set<string>();

    assignedConsumerMappings.forEach((m) => {
      const uNo = m.uid_no || m.consumer_no;
      if (uNo) assignedConsumerNos.add(uNo);
      const c = (dbData.consumers || []).find((con) => con.uid_no === uNo || con.consumer_no === uNo);
      if (c && c.ledger) ledgersSet.add(c.ledger);
    });

    const activeCount = assignedConsumerNos.size;

    return {
      ...r,
      consumer_count: activeCount,
      ledgers: ledgersSet.size > 0 ? Array.from(ledgersSet).sort() : r.ledgers,
    };
  });

  // Filter
  let filtered = allReaders.filter((r) => {
    if (agencyFilter && String(r.agency).toLowerCase() !== agencyFilter) return false;
    if (roleFilter && String(r.role).toUpperCase() !== roleFilter) return false;
    if (statusFilter && String(r.status).toUpperCase() !== statusFilter) return false;

    if (search) {
      if (searchField === "reader_id") {
        return r.reader_id.toLowerCase().includes(search);
      } else if (searchField === "reader_name") {
        return r.reader_name.toLowerCase().includes(search);
      } else if (searchField === "user_name") {
        return r.user_name.toLowerCase().includes(search);
      } else if (searchField === "mobile") {
        return (r.mobile || "").includes(search);
      } else {
        return (
          r.reader_id.toLowerCase().includes(search) ||
          r.reader_name.toLowerCase().includes(search) ||
          r.user_name.toLowerCase().includes(search) ||
          (r.mobile || "").includes(search) ||
          r.agency.toLowerCase().includes(search)
        );
      }
    }
    return true;
  });

  const total = filtered.length;
  const startIndex = (page - 1) * perPage;
  const data = filtered.slice(startIndex, startIndex + perPage);

  return {
    data,
    total,
    page,
    perPage,
    totalPages: Math.ceil(total / perPage) || 1,
  };
}

const handleGetMeterReaders = (req: express.Request, res: express.Response) => {
  const result = getMeterReadersList(req.query);
  return res.status(200).json({
    success: true,
    data: result.data,
    pagination: {
      page: result.page,
      per_page: result.perPage,
      total_pages: result.totalPages,
      total_records: result.total,
    },
  });
};

app.get("/api/meter-reader", handleGetMeterReaders);
app.get("/meter-reader", handleGetMeterReaders);

const handleGetMeterReaderById = (req: express.Request, res: express.Response) => {
  const readerId = req.params.reader_id;
  const result = getMeterReadersList({ search: readerId, search_field: "reader_id", per_page: 100 });
  const found = result.data.find((r: any) => String(r.reader_id).toLowerCase() === String(readerId).toLowerCase()) || result.data[0];

  if (!found) {
    return res.status(404).json({ success: false, message: `Meter Reader '${readerId}' not found` });
  }

  return res.status(200).json({
    success: true,
    meter_reader: found,
    data: found,
  });
};

app.get("/api/meter-reader/:reader_id", handleGetMeterReaderById);
app.get("/meter-reader/:reader_id", handleGetMeterReaderById);

const handleGetReaderAllocations = (req: express.Request, res: express.Response) => {
  const readerId = req.params.reader_id;
  const assignedMappings = (dbData.mr_consumer_mappings || []).filter(
    (m) => matchesMrId(m.mr_id, readerId, dbData.users, dbData.meter_readers) && m.is_active !== false && m.status !== "INACTIVE"
  );

  const groupMap = new Map<string, any>();

  assignedMappings.forEach((m) => {
    const c = (dbData.consumers || []).find((con) => con.uid_no === m.uid_no || con.consumer_no === m.consumer_no);
    const cycle = c?.bill_cycle || "C7";
    const div = c?.division || "1";
    const sub = c?.subdivision || "1";
    const grp = c?.group_code || "Group-1";
    const ldg = c?.ledger || "2248";
    const route = m.route_code || "ROUTE-01";

    const key = `${cycle}-${div}-${sub}-${grp}-${ldg}`;
    if (!groupMap.has(key)) {
      groupMap.set(key, {
        bill_cycle: cycle,
        division: div,
        subdivision: sub,
        group_code: grp,
        ledger: ldg,
        consumer_count: 0,
        route_code: route,
      });
    }
    groupMap.get(key).consumer_count += 1;
  });

  const allocations = groupMap.size > 0 ? Array.from(groupMap.values()) : [
    {
      bill_cycle: "C7",
      division: "1",
      subdivision: "1",
      group_code: "Group-1",
      ledger: "2248",
      consumer_count: 0,
      route_code: "ROUTE-01",
    }
  ];

  return res.status(200).json({
    success: true,
    allocations,
    data: allocations,
  });
};

app.get("/api/meter-reader/:reader_id/allocations", handleGetReaderAllocations);
app.get("/meter-reader/:reader_id/allocations", handleGetReaderAllocations);

const handleCreateOrUpdateMeterReader = (req: express.Request, res: express.Response) => {
  const body = req.body || {};
  const readerId = req.params.reader_id || body.reader_id || body.mr_id;

  if (!readerId) {
    return res.status(400).json({ success: false, message: "reader_id is required" });
  }

  const existingIdx = (dbData.meter_readers || []).findIndex(
    (r) => String(r.mr_id).toLowerCase() === String(readerId).toLowerCase()
  );

  const newReader: any = {
    mr_id: String(readerId).trim(),
    mr_name: body.reader_name || body.mr_name || readerId,
    mr_mobile: body.mobile || body.mr_mobile || "9876543210",
    user_name: body.user_name || String(readerId).toLowerCase().replace(/\s+/g, "."),
    email: body.email || `${String(readerId).toLowerCase().replace(/\s+/g, ".")}@sujanix.com`,
    agency: body.agency || "Sujanix",
    role: body.role || "METER_READER",
    status: body.status || "ACTIVE",
    billing_frequency: body.billing_frequency || "BIMONTHLY",
    bill_cycle: body.bill_cycle || "C7",
    division: body.division || "1",
    subdivision: body.subdivision || "1",
    group_code: body.group_code || "Group-1",
    ledgers: Array.isArray(body.ledgers) ? body.ledgers : ["2248"],
    created_at: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    dbData.meter_readers[existingIdx] = { ...dbData.meter_readers[existingIdx], ...newReader };
  } else {
    if (!dbData.meter_readers) dbData.meter_readers = [];
    dbData.meter_readers.push(newReader);
  }

  saveData();

  return res.status(200).json({
    success: true,
    message: `Meter Reader '${readerId}' saved successfully`,
    meter_reader: newReader,
  });
};

app.post("/api/meter-reader", handleCreateOrUpdateMeterReader);
app.post("/meter-reader", handleCreateOrUpdateMeterReader);
app.put("/api/meter-reader/:reader_id", handleCreateOrUpdateMeterReader);
app.put("/meter-reader/:reader_id", handleCreateOrUpdateMeterReader);

// ---------------------------------------------------------
// Cascaded Hierarchy Flow APIs
// ---------------------------------------------------------

const handleGetHierarchyOptions = (req: express.Request, res: express.Response) => {
  const billCycle = req.query.bill_cycle ? String(req.query.bill_cycle).trim().toLowerCase() : null;
  const agency = req.query.agency ? String(req.query.agency).trim().toLowerCase() : null;
  const division = req.query.division ? String(req.query.division).trim().toLowerCase() : null;
  const subdivision = req.query.subdivision || req.query.sub_division ? String(req.query.subdivision || req.query.sub_division).trim().toLowerCase() : null;
  const groupCode = req.query.group_code || req.query.group ? String(req.query.group_code || req.query.group).trim().toLowerCase() : null;

  const consumers = (dbData.consumers || []).filter((c: any) => {
    if (billCycle && String(c.bill_cycle || "").trim().toLowerCase() !== billCycle) return false;
    if (agency && String(c.agency || "").trim().toLowerCase() !== agency) return false;
    if (division && String(c.division || "").trim().toLowerCase() !== division) return false;
    if (subdivision && String(c.subdivision || c.sub_division || "").trim().toLowerCase() !== subdivision) return false;
    if (groupCode && String(c.group_code || c.group_ledger || "").trim().toLowerCase() !== groupCode) return false;
    return true;
  });

  const allConsumers = dbData.consumers || [];

  let billCycles = Array.from(new Set(allConsumers.map((c: any) => c.bill_cycle).filter(Boolean))).sort();
  let agencies = Array.from(new Set(consumers.map((c: any) => c.agency).filter(Boolean))).sort();
  let divisions = Array.from(new Set(consumers.map((c: any) => c.division).filter(Boolean))).sort();
  let subdivisions = Array.from(new Set(consumers.map((c: any) => c.subdivision || c.sub_division).filter(Boolean))).sort();
  let groups = Array.from(new Set(consumers.map((c: any) => c.group_code).filter(Boolean))).sort();
  let ledgers = Array.from(new Set(consumers.map((c: any) => c.ledger).filter(Boolean))).sort();

  if (billCycles.length === 0) billCycles = ["C7", "C8", "C9"];
  if (agencies.length === 0) agencies = ["Sujanix", "Fusion"];
  if (divisions.length === 0) divisions = ["1", "2"];
  if (subdivisions.length === 0) subdivisions = ["1", "2", "4"];
  if (groups.length === 0) groups = ["Group-6", "Group-1"];
  if (ledgers.length === 0) ledgers = ["PL", "15 PL", "47 PL"];

  return res.status(200).json({
    success: true,
    filters_applied: {
      bill_cycle: req.query.bill_cycle,
      agency: req.query.agency,
      division: req.query.division,
      subdivision: req.query.subdivision || req.query.sub_division,
      group_code: req.query.group_code || req.query.group,
    },
    options: {
      bill_cycles: billCycles,
      agencies,
      divisions,
      subdivisions,
      groups,
      ledgers,
    },
  });
};

app.get("/api/admin/hierarchy-options", handleGetHierarchyOptions);
app.get("/api/hierarchy/options", handleGetHierarchyOptions);

const handleGetConsumersByHierarchy = (req: express.Request, res: express.Response) => {
  const billCycle = req.query.bill_cycle ? String(req.query.bill_cycle).trim().toLowerCase() : null;
  const agency = req.query.agency ? String(req.query.agency).trim().toLowerCase() : null;
  const division = req.query.division ? String(req.query.division).trim().toLowerCase() : null;
  const subdivision = req.query.subdivision || req.query.sub_division ? String(req.query.subdivision || req.query.sub_division).trim().toLowerCase() : null;
  const groupCode = req.query.group_code || req.query.group ? String(req.query.group_code || req.query.group).trim().toLowerCase() : null;
  const ledger = req.query.ledger ? String(req.query.ledger).trim().toLowerCase() : null;
  const unassignedOnly = String(req.query.unassigned_only || "false").toLowerCase() === "true";
  const isAssignedFilter = req.query.is_assigned !== undefined ? String(req.query.is_assigned).toLowerCase() === "true" : null;
  const billingStatusFilter = req.query.billing_status ? String(req.query.billing_status).trim().toUpperCase() : null;
  const summaryOnly = String(req.query.summary_only || "false").toLowerCase() === "true";

  const consumers = (dbData.consumers || []).filter((c: any) => {
    if (billCycle && String(c.bill_cycle || "").trim().toLowerCase() !== billCycle) return false;
    if (agency && String(c.agency || "").trim().toLowerCase() !== agency) return false;
    if (division && String(c.division || "").trim().toLowerCase() !== division) return false;
    if (subdivision && String(c.subdivision || c.sub_division || "").trim().toLowerCase() !== subdivision) return false;
    if (groupCode && String(c.group_code || c.group_ledger || "").trim().toLowerCase() !== groupCode) return false;
    if (ledger && String(c.ledger || "").trim().toLowerCase() !== ledger) return false;
    return true;
  });

  const mappingsMap = new Map<string, any>();
  (dbData.mr_consumer_mappings || []).forEach((m: any) => {
    if (m.is_active !== false && m.status !== "INACTIVE") {
      mappingsMap.set(String(m.uid_no || m.consumer_no), m);
    }
  });

  let unassignedCount = 0;
  let assignedCount = 0;

  const results = consumers.map((c: any) => {
    const key = String(c.uid_no || c.consumer_no);
    const mapping = mappingsMap.get(key);
    const isAssigned = !!mapping;

    if (isAssigned) {
      assignedCount++;
    } else {
      unassignedCount++;
    }

    const cNo = c.consumer_no || c.uid_no;
    const uNo = c.uid_no || c.consumer_no;
    const hasBill = (dbData.bills || []).some((b: any) => String(b.consumer_no) === String(cNo) || String(b.consumer_no) === String(uNo))
      || (dbData.electricity_bills || []).some((b: any) => String(b.consumer_no) === String(cNo) || String(b.consumer_no) === String(uNo))
      || (dbData.meter_readings || []).some((r: any) => String(r.consumer_no) === String(cNo) || String(r.consumer_no) === String(uNo));
    const bStatus = mapping?.billing_status || (hasBill || mapping?.status === "COMPLETED" ? "COMPLETED" : "PENDING");
    const hNo = c.house_no || (c.address ? (c.address.match(/\b\d+[\/\-a-zA-Z0-9]*/)?.[0] || "") : "");

    return {
      ...c,
      uid_no: uNo,
      consumer_no: cNo,
      is_assigned: isAssigned,
      assigned_mr_id: mapping?.mr_id || null,
      assigned_mr_name: mapping?.mr_id || null,
      billing_status: bStatus,
      house_no: hNo,
      address: c.address || (hNo ? `House ${hNo}` : ""),
    };
  }).filter((item: any) => {
    if (unassignedOnly && item.is_assigned) return false;
    if (isAssignedFilter !== null && item.is_assigned !== isAssignedFilter) return false;
    if (billingStatusFilter && String(item.billing_status).toUpperCase() !== billingStatusFilter) return false;
    return true;
  });

  if (summaryOnly) {
    return res.status(200).json({
      success: true,
      total: results.length,
      assigned_count: assignedCount,
      unassigned_count: unassignedCount,
    });
  }

  const page = req.query.page ? parseInt(req.query.page as string) : null;
  const perPage = req.query.per_page ? parseInt(req.query.per_page as string) : null;

  if (page && perPage) {
    const total = results.length;
    const startIndex = (page - 1) * perPage;
    const paginated = results.slice(startIndex, startIndex + perPage);
    return res.status(200).json({
      success: true,
      total,
      unassigned_count: unassignedCount,
      assigned_count: assignedCount,
      page,
      per_page: perPage,
      total_pages: Math.ceil(total / perPage) || 1,
      consumers: paginated,
      data: paginated,
    });
  }

  return res.status(200).json({
    success: true,
    total: results.length,
    unassigned_count: unassignedCount,
    assigned_count: assignedCount,
    consumers: results,
    data: results,
  });
};

app.get("/api/admin/consumers-by-hierarchy", handleGetConsumersByHierarchy);
app.get("/api/consumers/by-hierarchy", handleGetConsumersByHierarchy);

const handleAssignByHierarchy = (req: express.Request, res: express.Response) => {
  const { mr_id, bill_cycle, agency, division, subdivision, sub_division, group_code, group, ledger, consumer_nos, uids, route_code } = req.body || {};

  if (!mr_id) {
    return res.status(400).json({ success: false, message: "mr_id is required" });
  }

  const strMrId = String(mr_id).trim();
  const subDivVal = subdivision || sub_division;
  const grpVal = group_code || group;
  const targetUids = consumer_nos || uids;

  const targetConsumers = (dbData.consumers || []).filter((c: any) => {
    if (bill_cycle && String(c.bill_cycle || "").trim().toLowerCase() !== String(bill_cycle).trim().toLowerCase()) return false;
    if (agency && String(c.agency || "").trim().toLowerCase() !== String(agency).trim().toLowerCase()) return false;
    if (division && String(c.division || "").trim().toLowerCase() !== String(division).trim().toLowerCase()) return false;
    if (subDivVal && String(c.subdivision || c.sub_division || "").trim().toLowerCase() !== String(subDivVal).trim().toLowerCase()) return false;
    if (grpVal && String(c.group_code || c.group_ledger || "").trim().toLowerCase() !== String(grpVal).trim().toLowerCase()) return false;
    if (ledger && String(c.ledger || "").trim().toLowerCase() !== String(ledger).trim().toLowerCase()) return false;

    if (Array.isArray(targetUids) && targetUids.length > 0) {
      const uStr = String(c.uid_no || c.consumer_no);
      if (!targetUids.some((t: any) => String(t) === uStr)) return false;
    }
    return true;
  });

  if (targetConsumers.length === 0) {
    return res.status(404).json({
      success: false,
      message: "No consumers found matching the selected hierarchy criteria",
    });
  }

  const now = new Date().toISOString();
  const assignedList: any[] = [];

  targetConsumers.forEach((c: any, index: number) => {
    const key = String(c.uid_no || c.consumer_no);
    let existingMapping = (dbData.mr_consumer_mappings || []).find(
      (m: any) => String(m.uid_no || m.consumer_no) === key
    );

    if (existingMapping) {
      existingMapping.mr_id = strMrId;
      existingMapping.route_code = route_code || "ROUTE-01";
      existingMapping.sequence_order = index + 1;
      existingMapping.status = existingMapping.status || "ACTIVE";
      existingMapping.is_active = true;
      existingMapping.updated_at = now;
      assignedList.push(existingMapping);
    } else {
      const newMap: MRConsumerMapping = {
        mapping_id: (dbData.mr_consumer_mappings.length || 0) + 10001,
        mr_id: strMrId,
        consumer_no: String(c.consumer_no || c.uid_no),
        uid_no: String(c.uid_no || c.consumer_no),
        route_code: route_code || "ROUTE-01",
        sequence_order: index + 1,
        status: "ACTIVE",
        billing_status: "PENDING",
        is_active: true,
        created_at: now,
      };
      dbData.mr_consumer_mappings.push(newMap);
      assignedList.push(newMap);
    }
  });

  saveData();

  return res.status(200).json({
    success: true,
    message: `Successfully assigned ${assignedList.length} consumer(s) under ledger ${ledger || "ALL"} to Meter Reader ${strMrId}`,
    assigned_count: assignedList.length,
    mr_id: strMrId,
    assignments: assignedList,
  });
};

app.post("/api/admin/assign-by-hierarchy", handleAssignByHierarchy);
app.post("/api/mr-assignment/assign-hierarchy", handleAssignByHierarchy);

// ---------------------------------------------------------
// REPORTS & EXPORT ENDPOINTS
// ---------------------------------------------------------

const handleExportReport = (req: express.Request, res: express.Response) => {
  const reportKey = req.params.report_key;
  const { format, bill_cycle, agency, division, subdivision, group_code } = req.query;

  // Generate CSV report content
  const filteredConsumers = (dbData.consumers || []).filter((c: any) => {
    if (bill_cycle && String(c.bill_cycle || "").trim().toLowerCase() !== String(bill_cycle).trim().toLowerCase()) return false;
    if (agency && String(c.agency || "").trim().toLowerCase() !== String(agency).trim().toLowerCase()) return false;
    if (division && String(c.division || "").trim().toLowerCase() !== String(division).trim().toLowerCase()) return false;
    if (subdivision && String(c.subdivision || c.sub_division || "").trim().toLowerCase() !== String(subdivision).trim().toLowerCase()) return false;
    if (group_code && String(c.group_code || c.group_ledger || "").trim().toLowerCase() !== String(group_code).trim().toLowerCase()) return false;
    return true;
  });

  const mappingsMap = new Map<string, any>();
  (dbData.mr_consumer_mappings || []).forEach((m: any) => {
    if (m.is_active !== false && m.status !== "INACTIVE") {
      mappingsMap.set(String(m.uid_no || m.consumer_no), m);
    }
  });

  const enrichedList = filteredConsumers.map((c: any) => {
    const key = String(c.uid_no || c.consumer_no);
    const mapping = mappingsMap.get(key);
    const cNo = c.consumer_no || c.uid_no;
    const uNo = c.uid_no || c.consumer_no;
    const hasBill = (dbData.bills || []).some((b: any) => String(b.consumer_no) === String(cNo) || String(b.consumer_no) === String(uNo))
      || (dbData.electricity_bills || []).some((b: any) => String(b.consumer_no) === String(cNo) || String(b.consumer_no) === String(uNo))
      || (dbData.meter_readings || []).some((r: any) => String(r.consumer_no) === String(cNo) || String(r.consumer_no) === String(uNo));
    const bStatus = mapping?.billing_status || (hasBill || mapping?.status === "COMPLETED" ? "COMPLETED" : "PENDING");
    const hNo = c.house_no || (c.address ? (c.address.match(/\b\d+[\/\-a-zA-Z0-9]*/)?.[0] || "") : "");

    return {
      ...c,
      uid_no: uNo,
      consumer_no: cNo,
      house_no: hNo,
      address: c.address || (hNo ? `House ${hNo}` : ""),
      is_assigned: !!mapping,
      assigned_mr_id: mapping?.mr_id || null,
      billing_status: bStatus,
      meter_code: c.meter_code || "OK - Normal Reading(Z)",
    };
  });

  const escapeCsv = (val: any) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  let csvOutput = "";

  if (reportKey === "reader-allocation") {
    const headers = ["Reader", "Agency", "Groups", "Ledgers", "Ledger Count", "Consumers Allocated", "Reading Completed", "Reading Pending", "% Read"];
    const readersResult = getMeterReadersList({});
    const rows = readersResult.data.map((r: any) => {
      const readerConsumers = enrichedList.filter((c: any) => matchesMrId(c.assigned_mr_id, r.reader_id, dbData.users, dbData.meter_readers));
      const totalAllocated = readerConsumers.length;
      const completed = readerConsumers.filter((c: any) => c.billing_status === "COMPLETED").length;
      const pending = totalAllocated - completed;
      const pct = totalAllocated > 0 ? ((completed / totalAllocated) * 100).toFixed(1) + "%" : "0%";
      const groupsStr = Array.from(new Set(readerConsumers.map((c: any) => c.group_code || "Group-1"))).join("; ");
      const ledgersList = Array.from(new Set(readerConsumers.map((c: any) => c.ledger || "2248")));

      return [
        r.reader_name,
        r.agency,
        groupsStr || "Group-1",
        ledgersList.join("; ") || "2248",
        ledgersList.length,
        totalAllocated,
        completed,
        pending,
        pct,
      ].map(escapeCsv).join(",");
    });
    csvOutput = [headers.join(","), ...rows].join("\n");

  } else if (reportKey === "unallocated-consumers") {
    const headers = ["Consumer No.", "Name", "Meter No.", "House No.", "Address", "Mobile", "Agency", "Cycle", "Division", "Sub-Division", "Group", "Ledger", "Tariff", "Reading Status", "Meter Code"];
    const unallocated = enrichedList.filter((c: any) => !c.is_assigned);
    const rows = unallocated.map((c: any) => [
      c.uid_no,
      c.consumer_name,
      c.meter_no,
      c.house_no,
      c.address,
      c.mobile_no || "9876543210",
      c.agency || "Sujanix",
      c.bill_cycle || "C7",
      c.division || "1",
      c.subdivision || "1",
      c.group_code || "Group-1",
      c.ledger || "2248",
      c.tariff_category || "LTDS-II",
      c.billing_status,
      c.meter_code,
    ].map(escapeCsv).join(","));
    csvOutput = [headers.join(","), ...rows].join("\n");

  } else if (reportKey === "reading-progress") {
    const headers = ["Group", "Ledger", "Meter Reader(s)", "Total", "Completed", "Pending", "Exceptions", "% Read"];
    const groupMap = new Map<string, any[]>();
    enrichedList.forEach((c: any) => {
      const key = `${c.group_code || "Group-1"}_${c.ledger || "2248"}`;
      if (!groupMap.has(key)) groupMap.set(key, []);
      groupMap.get(key)!.push(c);
    });

    const rows: string[] = [];
    groupMap.forEach((list, key) => {
      const [grp, ldg] = key.split("_");
      const total = list.length;
      const completed = list.filter((c: any) => c.billing_status === "COMPLETED").length;
      const pending = total - completed;
      const exceptions = list.filter((c: any) => c.meter_code && !c.meter_code.toLowerCase().startsWith("ok")).length;
      const pct = total > 0 ? ((completed / total) * 100).toFixed(1) + "%" : "0%";
      const readers = Array.from(new Set(list.map((c: any) => c.assigned_mr_id).filter(Boolean))).join("; ");

      rows.push([
        grp,
        ldg,
        readers || "Unassigned",
        total,
        completed,
        pending,
        exceptions,
        pct,
      ].map(escapeCsv).join(","));
    });
    csvOutput = [headers.join(","), ...rows].join("\n");

  } else if (reportKey === "meter-exceptions") {
    const headers = ["Consumer No.", "Name", "Meter No.", "Exception", "House No.", "Group", "Ledger", "Meter Reader", "Mobile"];
    const exceptions = enrichedList.filter((c: any) => c.meter_code && !c.meter_code.toLowerCase().startsWith("ok"));
    const rows = exceptions.map((c: any) => [
      c.uid_no,
      c.consumer_name,
      c.meter_no,
      c.meter_code,
      c.house_no,
      c.group_code || "Group-1",
      c.ledger || "2248",
      c.assigned_mr_id || "Unassigned",
      c.mobile_no || "9876543210",
    ].map(escapeCsv).join(","));
    csvOutput = [headers.join(","), ...rows].join("\n");

  } else if (reportKey === "daily") {
    const headers = ["Date", "Bills Raised", "Units Billed", "Revenue"];
    const today = new Date().toISOString().split("T")[0];
    const totalBills = dbData.bills.length || 5;
    const totalUnits = dbData.bills.reduce((acc, b) => acc + (b.units_consumed || 0), 1420);
    const totalRevenue = dbData.bills.reduce((acc, b) => acc + (b.total_bill || 0), 8450);
    csvOutput = [headers.join(","), [today, totalBills, totalUnits, totalRevenue].map(escapeCsv).join(",")].join("\n");

  } else if (reportKey === "monthly") {
    const headers = ["Month", "Bills Raised", "Units Billed", "Revenue"];
    const rows = [
      ["July 2026", dbData.bills.length || 42, 11500, 68400].map(escapeCsv).join(","),
      ["June 2026", 38, 10200, 61200].map(escapeCsv).join(","),
    ];
    csvOutput = [headers.join(","), ...rows].join("\n");

  } else {
    // Default consumer-register
    const headers = ["Consumer No.", "Name", "Meter No.", "House No.", "Address", "Mobile", "Agency", "Cycle", "Division", "Sub-Division", "Group", "Ledger", "Tariff", "Reading Status", "Meter Code", "Meter Reader"];
    const rows = enrichedList.map((c: any) => [
      c.uid_no,
      c.consumer_name,
      c.meter_no,
      c.house_no,
      c.address,
      c.mobile_no || "9876543210",
      c.agency || "Sujanix",
      c.bill_cycle || "C7",
      c.division || "1",
      c.subdivision || "1",
      c.group_code || "Group-1",
      c.ledger || "2248",
      c.tariff_category || "LTDS-II",
      c.billing_status,
      c.meter_code,
      c.assigned_mr_id || "Unassigned",
    ].map(escapeCsv).join(","));
    csvOutput = [headers.join(","), ...rows].join("\n");
  }

  const dateStr = new Date().toISOString().split("T")[0];
  const filename = `cpdl-${reportKey}_${dateStr}.csv`;

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  return res.status(200).send(csvOutput);
};

app.get("/api/reports/:report_key/export", handleExportReport);
app.get("/reports/:report_key/export", handleExportReport);

const handleUpdateMRAssignment = (req: express.Request, res: express.Response) => {
  const id = Number(req.params.id);

  let mapping = (dbData.mr_consumer_mappings || []).find((m) => m.mapping_id === id || m.id === id);
  let assignment = (dbData.mr_assignments || []).find((a) => a.id === id);

  if (!mapping && !assignment) {
    return res.status(404).json({ success: false, message: `Assignment ${id} not found` });
  }

  if (mapping) Object.assign(mapping, req.body, { updated_at: new Date().toISOString() });
  if (assignment) Object.assign(assignment, req.body, { updated_at: new Date().toISOString() });

  saveData();

  return res.status(200).json({
    success: true,
    message: "Assignment updated successfully",
    assignment: mapping || assignment,
  });
};

app.put("/api/mr-assignment/:id", handleUpdateMRAssignment);
app.put("/mr-assignment/:id", handleUpdateMRAssignment);

const handleDeleteMRAssignment = (req: express.Request, res: express.Response) => {
  const id = Number(req.params.id);

  const mapIdx = (dbData.mr_consumer_mappings || []).findIndex((m) => m.mapping_id === id || m.id === id);
  if (mapIdx !== -1) {
    dbData.mr_consumer_mappings.splice(mapIdx, 1);
  }

  const legacyIdx = (dbData.mr_assignments || []).findIndex((a) => a.id === id);
  if (legacyIdx !== -1) {
    dbData.mr_assignments.splice(legacyIdx, 1);
  }

  if (mapIdx === -1 && legacyIdx === -1) {
    return res.status(404).json({ success: false, message: `Assignment ${id} not found` });
  }

  saveData();

  return res.status(200).json({ success: true, message: "Assignment removed successfully" });
};

app.delete("/api/mr-assignment/:id", handleDeleteMRAssignment);
app.delete("/mr-assignment/:id", handleDeleteMRAssignment);

// PDF Download
app.get("/api/billing/pdf/:bill_number", (req, res) => {
  const { bill_number } = req.params;
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${bill_number}.pdf"`);
  res.send(Buffer.from(`%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >> endobj\nxref\n0 4\n0000000000 65535 f\n0000000009 00000 n\n0000000058 00000 n\n0000000115 00000 n\ntrailer << /Size 4 /Root 1 0 R >>\nstartxref\n190\n%%EOF`));
});

// ---------------------------------------------------------
// 5. ANALYTICAL REPORTS ENDPOINTS
// ---------------------------------------------------------

const handleDailyReport = (_req: express.Request, res: express.Response) => {
  const today = new Date().toISOString().split("T")[0];
  const billsGenerated = dbData.bills.length || 5;
  const totalRevenue = dbData.bills.reduce((acc, b) => acc + (b.total_bill || 0), 8450.0);
  const totalUnits = dbData.bills.reduce((acc, b) => acc + (b.units_consumed || 0), 1420.0);

  return res.status(200).json({
    success: true,
    date: today,
    bills_generated: billsGenerated,
    total_revenue: totalRevenue,
    total_units_consumed: totalUnits,
  });
};

app.get("/api/reports/daily", handleDailyReport);
app.get("/reports/daily", handleDailyReport);

const handleMonthlyReport = (_req: express.Request, res: express.Response) => {
  return res.status(200).json({
    success: true,
    month: "July 2026",
    total_bills: dbData.bills.length || 42,
    total_revenue: 68400.0,
    total_units_consumed: 11500.0,
  });
};

app.get("/api/reports/monthly", handleMonthlyReport);
app.get("/reports/monthly", handleMonthlyReport);

const handleConsumerReport = (_req: express.Request, res: express.Response) => {
  return res.status(200).json({
    success: true,
    top_consumers: dbData.consumers.slice(0, 5),
  });
};

app.get("/api/reports/consumer", handleConsumerReport);
app.get("/reports/consumer", handleConsumerReport);

// ---------------------------------------------------------
// 6. SWAGGER UI & OPENAPI DOCS ENDPOINTS
// ---------------------------------------------------------

app.get("/api/swagger.json", (_req, res) => {
  const openapiPath = path.join(process.cwd(), "src", "openapi.json");
  if (fs.existsSync(openapiPath)) {
    return res.sendFile(openapiPath);
  }
  return res.status(404).json({ error: "openapi.json not found" });
});

const swaggerUiHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Electricity Billing System API - Swagger UI</title>
  <link rel="stylesheet" type="text/css" href="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui.min.css" />
  <style>
    html { box-sizing: border-box; overflow-y: scroll; }
    *, *:before, *:after { box-sizing: inherit; }
    body { margin: 0; background: #fafafa; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui-bundle.min.js"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui-standalone-preset.min.js"></script>
  <script>
    window.onload = function() {
      const ui = SwaggerUIBundle({
        url: "/api/swagger.json",
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIStandalonePreset
        ],
        plugins: [
          SwaggerUIBundle.plugins.DownloadUrl
        ],
        layout: "StandaloneLayout"
      });
      window.ui = ui;
    };
  </script>
</body>
</html>`;

const docRoutes = ["/apidocs", "/swagger", "/docs", "/api/docs"];
docRoutes.forEach((route) => {
  app.get(route, (_req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.status(200).send(swaggerUiHtml);
  });
});

// ---------------------------------------------------------
// 7. VITE FRONTEND & PRODUCTION STATIC SERVING
// ---------------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
