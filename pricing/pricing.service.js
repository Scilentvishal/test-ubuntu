const db = require("../_helpers/db");
const { Op } = require("sequelize");
const { Team } = require("../_helpers/role");
const Pricing = db.Pricing; // Adjust based on your setup

module.exports = {
  createPricingTable,
  listPricingTables,
  getPricingTableById,
  updatePricingTable,
  deletePricingTable,
  listPricingWithUser,
  listPricingWithCompany,
  upsertPricingByCompany,
  getPriceByTypeOptimized
};

// Create a new pricing table entry
async function createPricingTable(data) {
  return await Pricing.create(data);
}

// List all pricing table entries with optional filters
async function listPricingTables(filters = {}) {
  const { type, userId, priceRange } = filters;
  const whereClause = {};
  if (type) whereClause.type = type;
  if (userId) whereClause.userId = userId;
  if (priceRange) {
    whereClause.price = {
      [Op.between]: priceRange, // Expecting priceRange as [min, max]
    };
  }
  return await Pricing.findAll({ where: whereClause });
}

async function listPricingWithUser(userId) {
  // 1. Fetch the user account
  const account = await db.Account.findByPk(userId);
  if (!account) throw new Error("Account not found");

  // 2. Determine the pricing owner (parent for team members, self for others)
  const pricingOwnerId = account.role === 'TeamMember' && account.parentId
    ? account.parentId
    : userId;

  // 3. Get the company ID linked to the pricing owner
  const pricingOwner = await db.Account.findByPk(pricingOwnerId, {
    include: [{
      model: db.verifyCompanies,
      as: 'company',
      attributes: ['id'],
      required: false
    }]
  });

  if (!pricingOwner) throw new Error("Pricing owner not found");

  const companyId = pricingOwner.company?.id;

  // 4. Fetch all pricing types first to ensure we get all possible types
  const allTypes = await Pricing.findAll({
    attributes: ['type'],
    group: ['type'],
    raw: true
  });
  // 5. Fetch pricing data with company priority
  let pricingData = [];
  if (companyId) {
    // MySQL-compatible query that prioritizes company-specific prices
    pricingData = await Pricing.sequelize.query(`
      SELECT p.type, p.price, p.updated_date
      FROM pricings p
      WHERE p.company_id = :companyId
      UNION
      SELECT d.type, d.price, d.updated_date
      FROM pricings d
      WHERE d.company_id IS NULL 
        AND d.type NOT IN (
          SELECT type FROM pricings WHERE company_id = :companyId
        )
      ORDER BY type
    `, {
      replacements: { companyId },
      type: Pricing.sequelize.QueryTypes.SELECT,
    });
  } else {
    // Fallback to default pricing if no company is linked
    pricingData = await Pricing.findAll({
      where: { company_id: null },
      attributes: ['type', 'price', 'updated_date'],
      order: [['type', 'ASC']],
      raw: true
    });
  }

  // 6. Ensure all types are represented
  const typeMap = new Map(pricingData.map(item => [item.type, item]));
  const result = allTypes.map(typeObj => {
    return typeMap.get(typeObj.type) || {
      type: typeObj.type,
      price: null,
      updated_date: null
    };
  });

  return result;
}

async function getPriceByTypeOptimized(userId, pricingType) {
  // 1. Fetch user account and determine pricing owner in a single query
  const account = await db.Account.findByPk(userId);
  if (!account) throw new Error("Account not found");

  const pricingOwnerId = account.role === 'TeamMember' && account.parentId
    ? account.parentId
    : userId;

  // 3. Get the company ID linked to the pricing owner
  const pricingOwner = await db.Account.findByPk(pricingOwnerId, {
    include: [{
      model: db.verifyCompanies,
      as: 'company',
      attributes: ['id'],
      required: false
    }]
  });

  if (!pricingOwner) throw new Error("Pricing owner not found");

  const companyId = pricingOwner.company?.id;

  // 3. Single query to get price with company priority
  const priceData = await Pricing.sequelize.query(`
    SELECT p.price, p.updated_date
    FROM pricings p
    WHERE p.type = :pricingType
    AND (
      p.company_id = :companyId OR
      (p.company_id IS NULL AND NOT EXISTS (
        SELECT 1 FROM pricings pc
        WHERE pc.type = :pricingType
        AND pc.company_id = :companyId
      ))
    )
    ORDER BY p.company_id DESC -- Prioritize company-specific prices
    LIMIT 1
  `, {
    replacements: { pricingType, companyId: companyId || null },
    type: Pricing.sequelize.QueryTypes.SELECT,
  });

  return {
    type: pricingType,
    price: priceData[0]?.price || null,
    updated_date: priceData[0]?.updated_date || null
  };
}

async function listPricingWithCompany(companyId) {
  if (!companyId) {
    throw new Error('Company ID is required');
  }

  const query = `
    SELECT 
      p.type,
      p.price,
      p.updated_date
    FROM pricings p
    WHERE (
      p.company_id = :companyId OR
      (p.company_id IS NULL AND NOT EXISTS (
        SELECT 1 FROM pricings 
        WHERE company_id = :companyId AND type = p.type
      ))
    )
    GROUP BY p.type
    ORDER BY p.type;
  `;

  const pricing = await Pricing.sequelize.query(query, {
    replacements: { companyId },
    type: Pricing.sequelize.QueryTypes.SELECT,
  });

  // Ensure all pricing types are represented
  const allTypes = await Pricing.findAll({
    attributes: ['type'],
    group: ['type'],
    raw: true
  });

  const typeMap = new Map(pricing.map(item => [item.type, item]));
  const result = allTypes.map(typeObj => {
    return typeMap.get(typeObj.type) || {
      type: typeObj.type,
      price: null,
      updated_date: null
    };
  });

  return result.filter(item => item.price !== 0);
}
// Get a specific pricing table entry by ID
async function getPricingTableById(id) {
  const pricing = await Pricing.findByPk(id);
  if (!pricing) throw new Error(`Pricing entry with ID ${id} not found.`);
  return pricing;
}

// Update a specific pricing table entry
async function updatePricingTable(id, updatedData) {
  const pricing = await getPricingTableById(id); // Throws error if not found
  return await pricing.update(updatedData);
}

// Delete a pricing table entry
async function deletePricingTable(id) {
  const pricing = await getPricingTableById(id); // Throws error if not found
  await pricing.destroy();
  return { message: `Pricing entry with ID ${id} deleted.` };
}


async function upsertPricingByCompany(companyId, type, price) {
  // Validate inputs
  if (!companyId || !type || price === undefined || price === null) {
    throw new Error('Company ID, type, and price are required');
  }

  // Check if price is a valid number
  if (isNaN(price) || price < 0) {
    throw new Error('Price must be a positive number');
  }

  try {
    // Try to find existing pricing record for this company and type
    const existingPricing = await Pricing.findOne({
      where: {
        company_id: companyId,
        type: type
      }
    });

    if (existingPricing) {
      // Update existing record
      return await existingPricing.update({
        price: price,
        updated_date: new Date()
      });
    } else {
      // Create new record
      return await Pricing.create({
        company_id: companyId,
        type: type,
        price: price,
        created_date: new Date(),
        updated_date: new Date()
      });
    }
  } catch (error) {
    throw new Error(`Failed to upsert pricing: ${error.message}`);
  }
}