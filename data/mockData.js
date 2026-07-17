// Mock data generator — simulates the kind of quote/order data
// each real vendor platform would expose via API.

const VENDORS = ['collisionlink', 'partstrader', 'ccc', 'opra', 'repairlink', 'partsbridge'];

const STATUSES = ['Received', 'Opened', 'Acknowledged', 'Fulfilled', 'Closed'];
const SLA_WINDOWS = [15, 30, 60];
const SALESPEOPLE = [
  'M. Ferreira', 'J. Nakamura', 'A. Bennett', 'R. Solis', 'T. Whitfield',
  'K. Osei', 'D. Park', 'L. Marchetti', 'S. Iverson', 'C. Duran'
];
const MAKES = ['Ford', 'Chevrolet', 'Toyota', 'GMC', 'RAM', 'Honda', 'Nissan', 'Subaru'];
const PART_NAMES = [
  'Front Bumper Cover', 'Radiator Support', 'Headlamp Assembly', 'Fender LH',
  'Hood Panel', 'Door Shell RH', 'Grille Assembly', 'Quarter Panel',
  'Tail Lamp Assembly', 'Brake Rotor Set', 'Alternator', 'Control Arm'
];
const CITIES = ['Salt Lake City, UT', 'Boise, ID', 'Denver, CO', 'Billings, MT', 'Portland, OR', 'Reno, NV', 'Cheyenne, WY'];

function seededRandom(seed) {
  let s = seed;
  return function () {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function pick(rand, arr) {
  return arr[Math.floor(rand() * arr.length)];
}

// function generateRecordsForVendor(vendor, count = 22) {
//   const seed = VENDORS.indexOf(vendor) * 1000 + 7;
//   const rand = seededRandom(seed + 1);
//   const records = [];
//   const now = Date.now();

//   for (let i = 0; i < count; i++) {
//     const createdMinutesAgo = Math.floor(rand() * 240);
//     const createdAt = new Date(now - createdMinutesAgo * 60000);
//     const sla = pick(rand, SLA_WINDOWS);
//     const status = pick(rand, STATUSES);
//     const isOrder = rand() > 0.45;
//     const ageMinutes = createdMinutesAgo;
//     const slaBreached = status !== 'Fulfilled' && status !== 'Closed' && ageMinutes > sla;

//     records.push({
//       id: `${vendor.toUpperCase().slice(0, 3)}-${10000 + i}`,
//       type: isOrder ? 'Order' : 'Quote',
//       vendor,
//       vendorDisplayName: vendorDisplayName(vendor),
//       status,
//       slaWindowMinutes: sla,
//       ageMinutes,
//       slaBreached,
//       salesperson: pick(rand, SALESPEOPLE),
//       vehicleMake: pick(rand, MAKES),
//       vin: `1${vendor.charAt(0).toUpperCase()}${Math.floor(rand() * 900000000 + 100000000)}`,
//       partDescription: pick(rand, PART_NAMES),
//       destination: pick(rand, CITIES),
//       amount: Math.round((rand() * 1400 + 60) * 100) / 100,
//       createdAt: createdAt.toISOString(),
//     });
//   }
//   return records.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
// }

function generateRecordsForVendor(vendor, count = 22) {
  const seed = VENDORS.indexOf(vendor) * 1000 + 7;
  const rand = seededRandom(seed + 1);
  const records = [];
  const now = Date.now();

  for (let i = 0; i < count; i++) {
    const createdMinutesAgo = Math.floor(rand() * 240);

    const createdAt = new Date(now - createdMinutesAgo * 60000);

    const sla = pick(rand, SLA_WINDOWS);
    const status = pick(rand, STATUSES);
    const isOrder = rand() > 0.45;

    const ageMinutes = createdMinutesAgo;
    const slaBreached =
      status !== 'Fulfilled' &&
      status !== 'Closed' &&
      ageMinutes > sla;

    // Additional time-related data
    const acknowledgedMinutes =
      Math.floor(rand() * Math.max(ageMinutes, 1));

    const fulfilledMinutes =
      status === 'Fulfilled' || status === 'Closed'
        ? acknowledgedMinutes + Math.floor(rand() * 90)
        : null;

    records.push({
      id: `${vendor.toUpperCase().slice(0, 3)}-${10000 + i}`,
      type: isOrder ? 'Order' : 'Quote',
      vendor,
      vendorDisplayName: vendorDisplayName(vendor),

      status,

      // SLA
      slaWindowMinutes: sla,
      ageMinutes,
      slaBreached,

      // Time dataset
      createdAt: createdAt.toISOString(),
      createdDate: createdAt.toISOString().split('T')[0],
      createdHour: createdAt.getHours(),
      dayOfWeek: createdAt.toLocaleDateString('en-US', {
        weekday: 'long',
      }),
      acknowledgedAt: new Date(
        createdAt.getTime() + acknowledgedMinutes * 60000
      ).toISOString(),
      fulfilledAt:
        fulfilledMinutes !== null
          ? new Date(
              createdAt.getTime() + fulfilledMinutes * 60000
            ).toISOString()
          : null,
      responseTimeMinutes: acknowledgedMinutes,
      fulfillmentTimeMinutes: fulfilledMinutes,

      salesperson: pick(rand, SALESPEOPLE),
      vehicleMake: pick(rand, MAKES),
      vin: `1${vendor.charAt(0).toUpperCase()}${Math.floor(
        rand() * 900000000 + 100000000
      )}`,
      partDescription: pick(rand, PART_NAMES),
      destination: pick(rand, CITIES),
      amount: Math.round((rand() * 1400 + 60) * 100) / 100,
    });
  }

  return records.sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
}

function vendorDisplayName(vendor) {
  const names = {
    collisionlink: 'CollisionLink',
    partstrader: 'PartsTrader',
    ccc: 'CCC Intelligent Solutions',
    opra: 'OPRA',
    repairlink: 'RepairLink',
    partsbridge: 'PartsBridge',
  };
  return names[vendor] || vendor;
}

module.exports = { VENDORS, vendorDisplayName, generateRecordsForVendor };
