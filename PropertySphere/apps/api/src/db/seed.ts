import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { pool } from './pool';

const SEED_USERS = [
  { id: '11111111-1111-4111-8111-111111111101', email: 'owner@propertysphere.local', full_name: 'Meera Nair', phone: '+91-98450-10001', role: 'OWNER' },
  { id: '11111111-1111-4111-8111-111111111102', email: 'owner2@propertysphere.local', full_name: 'Rohan Deshmukh', phone: '+91-98450-10002', role: 'OWNER' },
  { id: '11111111-1111-4111-8111-111111111103', email: 'broker@propertysphere.local', full_name: 'Vikram Menon', phone: '+91-98450-10003', role: 'BROKER' },
  { id: '11111111-1111-4111-8111-111111111104', email: 'prospect@propertysphere.local', full_name: 'Ananya Rao', phone: '+91-98450-10004', role: 'PROSPECTIVE_TENANT' },
  { id: '11111111-1111-4111-8111-111111111105', email: 'tenant@propertysphere.local', full_name: 'Karthik Iyer', phone: '+91-98450-10005', role: 'ACTIVE_TENANT' },
  { id: '11111111-1111-4111-8111-111111111106', email: 'facility@propertysphere.local', full_name: 'Suresh Kulkarni', phone: '+91-98450-10006', role: 'FACILITY_MANAGER' },
  { id: '11111111-1111-4111-8111-111111111107', email: 'admin@propertysphere.local', full_name: 'Priya Subramanian', phone: '+91-98450-10007', role: 'ADMIN' }
];

export async function runSeed(): Promise<{ seeded: boolean }> {
  const existing = await pool.query('SELECT COUNT(*)::int AS cnt FROM properties');
  if (existing.rows[0].cnt > 0) return { seeded: false };

  const passwordHash = await bcrypt.hash('PropertySphere#2026', 10);
  for (const u of SEED_USERS) {
    await pool.query(
      `INSERT INTO users(id, email, password_hash, full_name, phone, role) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (email) DO NOTHING`,
      [u.id, u.email, passwordHash, u.full_name, u.phone, u.role]
    );
  }

  const [owner1, owner2, broker, prospect, tenant, facility] = SEED_USERS.slice(0, 6).map((u) => u.id);

  const properties = [
    { id: '22222222-2222-4222-8222-222222222201', owner_id: owner1, broker_id: broker, facility_manager_id: facility, name: 'The Banyan Courtyard Residences', property_type: 'APARTMENT', address_line1: '42, 12th Main Road, HAL 2nd Stage', neighborhood: 'Indiranagar', city: 'Bengaluru', state: 'Karnataka', postal_code: '560038', latitude: 12.9749, longitude: 77.6412, year_built: 2021, description: 'Low-density architectural apartment building wrapped around a rain-fed central courtyard with deep teak verandas and natural cross-ventilation.', amenities: ['Covered Parking', 'Solar Power Backup', '24x7 Security', 'Courtyard Garden', 'EV Charging', 'Fiber Ready'] },
    { id: '22222222-2222-4222-8222-222222222202', owner_id: owner1, broker_id: broker, facility_manager_id: facility, name: 'Kaveri Terraces Villa Enclave', property_type: 'VILLA', address_line1: '18, 3rd Block, 80 Feet Road', neighborhood: 'Koramangala', city: 'Bengaluru', state: 'Karnataka', postal_code: '560034', latitude: 12.9296, longitude: 77.6285, year_built: 2019, description: 'Private stone-and-lime villas featuring double-height living galleries, shaded plunge pools, and mature frangipani gardens.', amenities: ['Private Garden', 'Covered Parking', '24x7 Security', 'Solar Power Backup', 'Study Loft'] },
    { id: '22222222-2222-4222-8222-222222222203', owner_id: owner2, broker_id: broker, facility_manager_id: facility, name: 'Ashoka Parkview Townhomes', property_type: 'TOWNHOUSE', address_line1: '7, 4th Block East, Near Lalbagh West', neighborhood: 'Jayanagar', city: 'Bengaluru', state: 'Karnataka', postal_code: '560011', latitude: 12.9255, longitude: 77.5838, year_built: 2022, description: 'Quiet tree-lined townhomes combining red brick facades, terrazzo floors, and expansive roof decks overlooking Jayanagar canopy.', amenities: ['Terrace Deck', 'Covered Parking', 'Rainwater Harvesting', 'Fiber Ready', '24x7 Security'] },
    { id: '22222222-2222-4222-8222-222222222204', owner_id: owner2, broker_id: broker, facility_manager_id: facility, name: 'Meridian Loft & Studio Suites', property_type: 'STUDIO', address_line1: '104, Whitefield Main Road, Palm Meadows Axis', neighborhood: 'Whitefield', city: 'Bengaluru', state: 'Karnataka', postal_code: '560066', latitude: 12.9682, longitude: 77.7478, year_built: 2024, description: 'Minimalist acoustic-insulated studio lofts designed for engineering leads and founders commuting along the Whitefield metro corridor.', amenities: ['Metro Proximity', 'Coworking Lounge', 'Gym', '24x7 Security', 'Fiber Ready', 'Power Backup'] },
    { id: '22222222-2222-4222-8222-222222222205', owner_id: owner1, broker_id: broker, facility_manager_id: facility, name: 'Sankey Canopy Penthouse House', property_type: 'APARTMENT', address_line1: '9, Sankey Tank Road, Upper Palace Orchards', neighborhood: 'Sadashivanagar', city: 'Bengaluru', state: 'Karnataka', postal_code: '560080', latitude: 13.0094, longitude: 77.5752, year_built: 2023, description: 'Full-floor lateral residences facing Sankey Tank with acoustic triple glazing, chef kitchens, and private lift foyers.', amenities: ['Private Elevator', 'Lake View', 'EV Charging', 'Concierge', 'Covered Parking', '24x7 Security'] },
    { id: '22222222-2222-4222-8222-222222222206', owner_id: owner2, broker_id: broker, facility_manager_id: facility, name: 'Agara Design House Suites', property_type: 'COMMERCIAL', address_line1: '27th Main, Sector 1', neighborhood: 'HSR Layout', city: 'Bengaluru', state: 'Karnataka', postal_code: '560102', latitude: 12.9121, longitude: 77.6446, year_built: 2023, description: 'Daylit boutique studio-offices with exposed concrete ceilings, modular meeting rooms, and dedicated fiber redundancy.', amenities: ['Fiber Ready', 'Power Backup', 'Covered Parking', 'Conference Room', '24x7 Security'] }
  ];

  for (const p of properties) {
    await pool.query(
      `INSERT INTO properties(id, owner_id, broker_id, facility_manager_id, name, property_type, address_line1, neighborhood, city, state, postal_code, latitude, longitude, year_built, description, amenities)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [p.id, p.owner_id, p.broker_id, p.facility_manager_id, p.name, p.property_type, p.address_line1, p.neighborhood, p.city, p.state, p.postal_code, p.latitude, p.longitude, p.year_built, p.description, p.amenities]
    );
  }

  const units = [
    { id: '33333333-3333-4333-8333-333333333301', property_id: properties[0].id, unit_code: 'BC-301', floor_number: 3, bedrooms: 2, bathrooms: 2.0, area_sqft: 1420, monthly_rent: 68000, security_deposit: 204000, estimated_market_value: 17500000, furnishing: 'SEMI_FURNISHED', status: 'AVAILABLE' },
    { id: '33333333-3333-4333-8333-333333333302', property_id: properties[0].id, unit_code: 'BC-202', floor_number: 2, bedrooms: 3, bathrooms: 3.0, area_sqft: 1860, monthly_rent: 88000, security_deposit: 264000, estimated_market_value: 22800000, furnishing: 'FURNISHED', status: 'OCCUPIED' },
    { id: '33333333-3333-4333-8333-333333333303', property_id: properties[1].id, unit_code: 'KT-V04', floor_number: 1, bedrooms: 4, bathrooms: 4.5, area_sqft: 3150, monthly_rent: 155000, security_deposit: 465000, estimated_market_value: 44000000, furnishing: 'SEMI_FURNISHED', status: 'AVAILABLE' },
    { id: '33333333-3333-4333-8333-333333333304', property_id: properties[2].id, unit_code: 'AP-T02', floor_number: 1, bedrooms: 3, bathrooms: 3.0, area_sqft: 2180, monthly_rent: 92000, security_deposit: 276000, estimated_market_value: 25500000, furnishing: 'UNFURNISHED', status: 'AVAILABLE' },
    { id: '33333333-3333-4333-8333-333333333305', property_id: properties[3].id, unit_code: 'ML-608', floor_number: 6, bedrooms: 1, bathrooms: 1.0, area_sqft: 740, monthly_rent: 36000, security_deposit: 108000, estimated_market_value: 8400000, furnishing: 'FURNISHED', status: 'AVAILABLE' },
    { id: '33333333-3333-4333-8333-333333333306', property_id: properties[4].id, unit_code: 'SC-PH1', floor_number: 5, bedrooms: 3, bathrooms: 3.5, area_sqft: 2780, monthly_rent: 175000, security_deposit: 525000, estimated_market_value: 49500000, furnishing: 'FURNISHED', status: 'AVAILABLE' },
    { id: '33333333-3333-4333-8333-333333333307', property_id: properties[5].id, unit_code: 'AD-402', floor_number: 4, bedrooms: 0, bathrooms: 2.0, area_sqft: 1650, monthly_rent: 112000, security_deposit: 336000, estimated_market_value: 26500000, furnishing: 'SEMI_FURNISHED', status: 'AVAILABLE' }
  ];

  for (const u of units) {
    await pool.query(
      `INSERT INTO units(id, property_id, unit_code, floor_number, bedrooms, bathrooms, area_sqft, monthly_rent, security_deposit, estimated_market_value, furnishing, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [u.id, u.property_id, u.unit_code, u.floor_number, u.bedrooms, u.bathrooms, u.area_sqft, u.monthly_rent, u.security_deposit, u.estimated_market_value, u.furnishing, u.status]
    );
  }

  const listings = [
    { id: '44444444-4444-4444-8444-444444444401', unit_id: units[0].id, title: 'East-Facing Courtyard 2BHK with Deep Teak Veranda', summary: 'Sunlit third-floor residence overlooking the banyan courtyard with acoustic glazing and modular study nook.', asking_rent: 68000, deposit_amount: 204000, available_from: '2026-12-01', status: 'PUBLISHED', architecture_variant: 'courtyard' },
    { id: '44444444-4444-4444-8444-444444444402', unit_id: units[2].id, title: 'Double-Height 4BHK Stone Villa with Private Garden', summary: 'Quiet cul-de-sac sanctuary in Koramangala 3rd Block featuring lime-plastered walls and shaded courtyard dining.', asking_rent: 155000, deposit_amount: 465000, available_from: '2026-12-10', status: 'PUBLISHED', architecture_variant: 'villa' },
    { id: '44444444-4444-4444-8444-444444444403', unit_id: units[3].id, title: 'Brick & Terrazzo 3BHK Townhome with Roof Deck', summary: 'Three-level Jayanagar townhome with skylight stair core, native garden terrace, and private garage.', asking_rent: 92000, deposit_amount: 276000, available_from: '2026-12-05', status: 'PUBLISHED', architecture_variant: 'townhouse' },
    { id: '44444444-4444-4444-8444-444444444404', unit_id: units[4].id, title: 'Minimalist 6th-Floor Loft Studio near Whitefield Metro', summary: 'Turnkey architectural studio with walnut built-ins, acoustic glass partitions, and direct metro access.', asking_rent: 36000, deposit_amount: 108000, available_from: '2026-12-01', status: 'PUBLISHED', architecture_variant: 'loft' },
    { id: '44444444-4444-4444-8444-444444444405', unit_id: units[5].id, title: 'Sankey Canopy Full-Floor 3BHK Lateral Penthouse', summary: 'Panoramic canopy views over Sankey Tank, private elevator vestibule, and curated Italian kitchen millwork.', asking_rent: 175000, deposit_amount: 525000, available_from: '2026-12-15', status: 'PUBLISHED', architecture_variant: 'penthouse' },
    { id: '44444444-4444-4444-8444-444444444406', unit_id: units[6].id, title: 'Daylit 1,650 sq.ft Architectural Studio Office', summary: 'Boutique plug-and-play studio workspace on 27th Main HSR with acoustic phone booths and terrace pantry.', asking_rent: 112000, deposit_amount: 336000, available_from: '2026-12-01', status: 'PUBLISHED', architecture_variant: 'studio' },
    { id: '44444444-4444-4444-8444-444444444407', unit_id: units[1].id, title: 'Banyan Courtyard 3BHK Corner Residence (Leased)', summary: 'Currently leased under active tenancy agreement.', asking_rent: 88000, deposit_amount: 264000, available_from: '2026-06-01', status: 'LEASED', architecture_variant: 'courtyard' }
  ];

  for (const l of listings) {
    await pool.query(
      `INSERT INTO listings(id, unit_id, broker_id, title, summary, asking_rent, deposit_amount, available_from, status, architecture_variant, published_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NOW())`,
      [l.id, l.unit_id, broker, l.title, l.summary, l.asking_rent, l.deposit_amount, l.available_from, l.status, l.architecture_variant]
    );
    await pool.query(`INSERT INTO listing_history(listing_id, previous_status, new_status, new_rent, changed_by, reason) VALUES ($1,NULL,$2,$3,$4,'Initial seed publication')`, [l.id, l.status, l.asking_rent, broker]);
  }

  const activeLeaseId = '55555555-5555-4555-8555-555555555501';
  await pool.query(
    `INSERT INTO leases(id, unit_id, owner_id, tenant_id, broker_id, start_date, end_date, monthly_rent, security_deposit, due_day_of_month, status, esign_envelope_id, esign_status, esign_signed_at, deposit_verified, activated_at)
     VALUES ($1,$2,$3,$4,$5,'2026-06-01','2027-05-31',88000,264000,5,'ACTIVE','env_sandbox_seed_001','SIGNED_SANDBOX',NOW() - INTERVAL '180 days',TRUE,NOW() - INTERVAL '180 days')`,
    [activeLeaseId, units[1].id, owner1, tenant, broker]
  );
  await pool.query(`INSERT INTO lease_occupants(lease_id, full_name, relationship, is_primary) VALUES ($1,'Karthik Iyer','PRIMARY_TENANT',TRUE),($1,'Divya Iyer','SPOUSE',FALSE)`, [activeLeaseId]);
  await pool.query(`INSERT INTO deposits(lease_id, tenant_id, required_amount, held_amount, status) VALUES ($1,$2,264000,264000,'HELD')`, [activeLeaseId, tenant]);

  const schedules = [
    { start: '2026-09-01', end: '2026-09-30', due: '2026-09-05', amt: 88000, paid: 88000, status: 'PAID' },
    { start: '2026-10-01', end: '2026-10-31', due: '2026-10-05', amt: 88000, paid: 88000, status: 'PAID' },
    { start: '2026-11-01', end: '2026-11-30', due: '2026-11-05', amt: 88000, paid: 40000, status: 'OVERDUE' },
    { start: '2026-12-01', end: '2026-12-31', due: '2026-12-05', amt: 88000, paid: 0, status: 'PENDING' },
    { start: '2027-01-01', end: '2027-01-31', due: '2027-01-05', amt: 88000, paid: 0, status: 'PENDING' }
  ];
  for (const s of schedules) {
    const r = await pool.query(
      `INSERT INTO rent_schedules(lease_id, period_start, period_end, due_date, amount_due, amount_paid, status, paid_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [activeLeaseId, s.start, s.end, s.due, s.amt, s.paid, s.status, s.status === 'PAID' ? new Date(s.due) : null]
    );
    if (s.paid > 0) {
      await pool.query(
        `INSERT INTO payments(lease_id, rent_schedule_id, payer_id, payment_type, expected_amount, amount, provider_reference, status) VALUES ($1,$2,$3,'RENT',$4,$5,$6,'SUCCEEDED')`,
        [activeLeaseId, r.rows[0].id, tenant, s.amt, s.paid, `pay_seed_${s.due}`]
      );
    }
  }

  const inqRes = await pool.query(
    `INSERT INTO inquiries(listing_id, prospect_id, prospect_name, prospect_email, prospect_phone, message, desired_move_in, assigned_broker_id, status)
     VALUES ($1,$2,'Ananya Rao','prospect@propertysphere.local','+91-98450-10004','Interested in a 24-month corporate lease for BC-301. Can we view Thursday afternoon?','2026-12-05',$3,'VISIT_SCHEDULED') RETURNING id`,
    [listings[0].id, prospect, broker]
  );
  await pool.query(
    `INSERT INTO site_visits(listing_id, inquiry_id, prospect_id, broker_id, scheduled_start, scheduled_end, status, notes)
     VALUES ($1,$2,$3,$4,NOW() + INTERVAL '2 days',NOW() + INTERVAL '2 days 1 hour','SCHEDULED','Bring courtyard floorplan and parking allocation map')`,
    [listings[0].id, inqRes.rows[0].id, prospect, broker]
  );
  await pool.query(
    `INSERT INTO applications(id, listing_id, unit_id, applicant_id, broker_id, desired_start_date, lease_term_months, monthly_income, employer_name, occupants_count, status)
     VALUES ('66666666-6666-4666-8666-666666666601',$1,$2,$3,$4,'2026-12-05',12,340000,'Meridian Systems Pvt Ltd',2,'UNDER_REVIEW')`,
    [listings[0].id, units[0].id, prospect, broker]
  );
  await pool.query(
    `INSERT INTO maintenance_requests(property_id, unit_id, lease_id, reported_by, assigned_to, title, description, category, priority, status, estimated_cost, actual_cost, sla_due_at)
     VALUES
     ($1,$2,$3,$4,$5,'Master Bedroom Inverter AC Condenser Noise','Rattling vibration from balcony condenser unit when compressor cycles at night.','HVAC','HIGH','IN_PROGRESS',6500,4800,NOW() + INTERVAL '24 hours'),
     ($1,$2,$3,$4,$5,'Kitchen Under-Sink P-Trap Slow Drip','Minor seepage noticed under utility sink after dishwasher cycle.','PLUMBING','MEDIUM','ASSIGNED',2200,0,NOW() + INTERVAL '48 hours'),
     ($6,$7,NULL,$8,$5,'Courtyard Perimeter Floodlight Sensor Calibration','Motion sensor near East gate triggers intermittently during heavy wind.','ELECTRICAL','LOW','RESOLVED',3500,3100,NOW() - INTERVAL '12 hours')`,
    [properties[0].id, units[1].id, activeLeaseId, tenant, facility, properties[1].id, units[2].id, owner1]
  );
  const docChecksum = crypto.createHash('sha256').update('SANDBOX_LEASE_AGREEMENT_BC202').digest('hex');
  await pool.query(
    `INSERT INTO documents(id, owner_user_id, property_id, lease_id, document_type, file_name, content_type, size_bytes, storage_bucket, storage_key, sha256_checksum, is_confidential)
     VALUES ('77777777-7777-4777-8777-777777777701',$1,$2,$3,'LEASE_AGREEMENT','BC-202_Lease_Agreement_Sandbox.txt','text/plain',412,'private-docs','leases/bc202-sandbox-agreement.txt',$4,TRUE)`,
    [owner1, properties[0].id, activeLeaseId, docChecksum]
  );
  await pool.query(
    `INSERT INTO audit_logs(actor_id, actor_role, action, entity_type, entity_id, metadata) VALUES ($1,'ADMIN','SYSTEM_SEED','PORTFOLIO','propertysphere','{"properties":6,"units":7,"activeLeases":1}'::jsonb)`,
    [SEED_USERS[6].id]
  );
  return { seeded: true };
}

if (require.main === module) {
  runSeed().then((r) => { console.log(JSON.stringify({ event: 'seed_complete', ...r })); return pool.end(); }).catch((e) => { console.error(e); process.exit(1); });
}
