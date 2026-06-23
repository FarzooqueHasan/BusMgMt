import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());
app.use(express.text({ type: 'text/plain' }));

// Ensure data folder exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR);
}

// File paths
const busesPath = path.join(DATA_DIR, 'buses.json');
const kmEntriesPath = path.join(DATA_DIR, 'km_entries.json');
const fuelEntriesPath = path.join(DATA_DIR, 'fuel_entries.json');
const maintEntriesPath = path.join(DATA_DIR, 'maintenance_entries.json');
const tokensPath = path.join(DATA_DIR, 'tokens.json');

// Reading and writing helpers
const readJson = (filePath, defaultVal = []) => {
  if (!fs.existsSync(filePath)) return defaultVal;
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(content);
  } catch (e) {
    return defaultVal;
  }
};

const writeJson = (filePath, data) => {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
};

// Seed function to generate 30 days of sample data
const seedDatabase = () => {
  const buses = readJson(busesPath);
  if (buses.length > 0) return; // Database already seeded/contains data

  console.log('Seeding local mock database with 30 days of operations data for 5 buses...');

  // 1. Seed Buses
  const seedBuses = [
    { id: 'BUS-01', registration_no: 'DL-1CA-1001', nickname: 'Route 1 - East Wing', driver_name: 'Rajesh Kumar', fuel_type: 'Diesel', status: 'Active' },
    { id: 'BUS-02', registration_no: 'DL-1CA-1002', nickname: 'Route 2 - West End', driver_name: 'Amit Sharma', fuel_type: 'Diesel', status: 'Active' },
    { id: 'BUS-03', registration_no: 'DL-1CA-1003', nickname: 'Route 3 - Green Park', driver_name: 'Sanjay Singh', fuel_type: 'Diesel', status: 'Active' },
    { id: 'BUS-04', registration_no: 'DL-1CA-1004', nickname: 'Route 4 - Sector 15', driver_name: 'Vijay Yadav', fuel_type: 'Diesel', status: 'Active' },
    { id: 'BUS-05', registration_no: 'DL-1CA-1005', nickname: 'Route 5 - South Hub', driver_name: 'Ramesh Verma', fuel_type: 'Under Repair', driver_name: 'Naresh Pal', status: 'Active' }
  ];
  writeJson(busesPath, seedBuses);

  // 2. Seed KM, Fuel, Maintenance for past 30 days
  const kmEntries = [];
  const fuelEntries = [];
  const maintEntries = [];

  // Odometer starting values
  const odometers = {
    'BUS-01': 12000,
    'BUS-02': 15400,
    'BUS-03': 9800,
    'BUS-04': 24300,
    'BUS-05': 31100
  };

  const busFuelFills = {
    'BUS-01': 0, 'BUS-02': 0, 'BUS-03': 0, 'BUS-04': 0, 'BUS-05': 0
  };

  const fuelEfficiency = {
    'BUS-01': 5.2, // km per litre
    'BUS-02': 4.8,
    'BUS-03': 6.0,
    'BUS-04': 4.5,
    'BUS-05': 5.0
  };

  const categories = ['Tyre', 'Engine', 'Brake', 'Body', 'Electrical', 'Other'];

  const now = new Date();
  for (let i = 30; i >= 1; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];

    // Sunday check - school buses usually don't run on Sundays
    const isSunday = d.getDay() === 0;

    seedBuses.forEach(bus => {
      const startOdo = odometers[bus.id];
      let distance = 0;
      let note = '';

      if (isSunday) {
        note = 'Sunday - Holiday';
      } else {
        // Randomly simulate breakdowns or active status
        if (bus.id === 'BUS-05' && i >= 10 && i <= 13) {
          // Bus 5 was under repair for 4 days
          note = 'Under Repair - Brake replacement';
        } else {
          // Normal operations
          distance = Math.floor(Math.random() * 50) + 80; // 80 - 130 km
          odometers[bus.id] += distance;
          busFuelFills[bus.id] += distance;
        }
      }

      kmEntries.push({
        id: `KM-${bus.id}-${dateStr}`,
        bus_id: bus.id,
        date: dateStr,
        prev_reading: startOdo,
        reading: startOdo + distance,
        distance_run: distance,
        note: note
      });

      // Fuel entries - fill up every ~400 kms
      if (busFuelFills[bus.id] >= 400 && !isSunday) {
        const kmsDriven = busFuelFills[bus.id];
        const litres = Math.round(kmsDriven / fuelEfficiency[bus.id]);
        const pricePerLitre = 92.5; // Average fuel price in ₹
        const amount = Math.round(litres * pricePerLitre);

        fuelEntries.push({
          id: `FL-${bus.id}-${dateStr}`,
          bus_id: bus.id,
          date: dateStr,
          litres: litres,
          amount_paid: amount,
          odometer: odometers[bus.id],
          vendor: 'Bharat Petroleum'
        });

        busFuelFills[bus.id] = 0; // reset counter
      }

      // Random maintenance items
      if (Math.random() < 0.02 && !isSunday) { // 2% chance per day per bus
        const category = categories[Math.floor(Math.random() * categories.length)];
        let cost = 0;
        let desc = '';
        if (category === 'Tyre') {
          cost = 6500;
          desc = 'New tyre replacement';
        } else if (category === 'Engine') {
          cost = 4500;
          desc = 'Mobil Engine Oil & filter change';
        } else if (category === 'Brake') {
          cost = 3200;
          desc = 'Front brake shoe replacement';
        } else {
          cost = Math.floor(Math.random() * 1500) + 500;
          desc = `${category} alignment and checkup`;
        }

        maintEntries.push({
          id: `MT-${bus.id}-${dateStr}`,
          bus_id: bus.id,
          date: dateStr,
          description: desc,
          cost: cost,
          vendor: 'Sanjay Auto Works',
          category: category,
          next_due_date: new Date(d.getTime() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          next_due_km: odometers[bus.id] + 5000
        });
      }
    });
  }

  writeJson(kmEntriesPath, kmEntries);
  writeJson(fuelEntriesPath, fuelEntries);
  writeJson(maintEntriesPath, maintEntries);
  writeJson(tokensPath, []);
  console.log('Seeding completed successfully!');
};

// Route matching GET Code.gs doGet
app.get('/api', (req, res) => {
  const { action } = req.query;
  
  // Seed if needed before serving
  seedDatabase();

  try {
    switch (action) {
      case 'getBuses':
        return res.json({ success: true, data: readJson(busesPath) });
      case 'getKmEntries':
        return res.json({ success: true, data: readJson(kmEntriesPath) });
      case 'getFuelEntries':
        return res.json({ success: true, data: readJson(fuelEntriesPath) });
      case 'getMaintenanceEntries':
        return res.json({ success: true, data: readJson(maintEntriesPath) });
      default:
        return res.status(400).json({ success: false, error: 'Invalid action' });
    }
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Route matching POST Code.gs doPost
app.post('/api', (req, res) => {
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch(e) {}
  }
  const { action, data } = body;
  
  seedDatabase();

  try {
    switch (action) {
      case 'saveBuses': {
        writeJson(busesPath, data);
        return res.json({ success: true, message: 'Bus Master updated successfully' });
      }
      
      case 'saveDailyKm': {
        const dateStr = data.date;
        const newEntries = data.entries; // Array of entries for this date
        
        let kmEntries = readJson(kmEntriesPath);
        
        // Loop and either update or add new
        newEntries.forEach(entry => {
          if (entry.prev_reading > 0 && entry.reading < entry.prev_reading) {
            throw new Error(`Validation Error: Reading cannot be less than previous reading for Bus ${entry.bus_id}`);
          }
          
          const record = {
            id: entry.id || `KM-${entry.bus_id}-${dateStr}`,
            bus_id: entry.bus_id,
            date: dateStr,
            reading: entry.reading,
            prev_reading: entry.prev_reading,
            distance_run: entry.distance_run,
            note: entry.note || ''
          };
          
          const idx = kmEntries.findIndex(k => k.bus_id === entry.bus_id && k.date === dateStr);
          if (idx !== -1) {
            kmEntries[idx] = record; // update
          } else {
            kmEntries.push(record); // append
          }
        });
        
        writeJson(kmEntriesPath, kmEntries);
        return res.json({ success: true, message: 'KM entries saved successfully' });
      }
      
      case 'addFuel': {
        const fuelEntries = readJson(fuelEntriesPath);
        const record = {
          id: `FL-${data.bus_id}-${Date.now()}`,
          bus_id: data.bus_id,
          date: data.date,
          litres: Number(data.litres),
          amount_paid: Number(data.amount_paid),
          odometer: data.odometer ? Number(data.odometer) : '',
          vendor: data.vendor || ''
        };
        fuelEntries.push(record);
        writeJson(fuelEntriesPath, fuelEntries);
        return res.json({ success: true, data: record });
      }
      
      case 'addMaintenance': {
        const maintEntries = readJson(maintEntriesPath);
        const record = {
          id: `MT-${data.bus_id}-${Date.now()}`,
          bus_id: data.bus_id,
          date: data.date,
          description: data.description,
          cost: Number(data.cost),
          vendor: data.vendor || '',
          category: data.category,
          next_due_date: data.next_due_date || '',
          next_due_km: data.next_due_km ? Number(data.next_due_km) : ''
        };
        maintEntries.push(record);
        writeJson(maintEntriesPath, maintEntries);
        return res.json({ success: true, data: record });
      }
      
      case 'registerToken': {
        const tokens = readJson(tokensPath);
        const exists = tokens.some(t => t.token === data.token);
        if (!exists) {
          tokens.push({
            token: data.token,
            device_info: data.device_info || '',
            last_updated: new Date().toISOString()
          });
          writeJson(tokensPath, tokens);
        }
        return res.json({ success: true, message: 'Token registered successfully' });
      }
      
      default:
        return res.status(400).json({ success: false, error: 'Invalid POST action' });
    }
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Mock API Server is running on http://localhost:${PORT}`);
  // Run seed check at start
  seedDatabase();
});
