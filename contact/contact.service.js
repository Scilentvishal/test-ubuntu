const db = require("../_helpers/db");
const Contact = db.contact;

module.exports = {
  createContact,
  getAllContacts,
  getContactById,
  deleteContact,
};

// Create a new contact
async function createContact(data) {
  return await Contact.create(data);
}

// Get all contacts
async function getAllContacts() {
  return await Contact.findAll();
}

// Get a single contact by ID
async function getContactById(id) {
  return await Contact.findByPk(id);
}

// Delete a contact by ID
async function deleteContact(id) {
  const contact = await Contact.findByPk(id);
  if (!contact) {
    throw new Error(`Contact with ID ${id} not found.`);
  }
  await contact.destroy();
  return { message: 'Contact deleted successfully.' };
}
