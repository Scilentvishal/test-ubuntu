const contactService = require('./contact.service');
const express = require("express");
const router = express.Router();


router.post('/', create);
router.get('/', getAll);
router.get('/:id', getById);
router.delete('/:id', remove);

module.exports = router; // Export the router

// Create a new contact
async function create(req, res, next) {
  try {
    const data = {
      name: req.body.name,
      email: req.body.email,
      message: req.body.message,
    };
    const contact = await contactService.createContact(data);
  
    res.status(201).json({ message: 'Contact created successfully', contact });
  } catch (error) {
    next(error);
  }
}

// Get all contacts
async function getAll(req, res, next) {
  try {
    const contacts = await contactService.getAllContacts();
    res.status(200).json(contacts);
  } catch (error) {
    next(error);
  }
}

// Get a contact by ID
async function getById(req, res, next) {
  try {
    const contact = await contactService.getContactById(req.params.id);
    if (!contact) {
      return res.status(404).json({ message: 'Contact not found' });
    }
    res.status(200).json(contact);
  } catch (error) {
    next(error);
  }
}

// Delete a contact
async function remove(req, res, next) {
  try {
    const result = await contactService.deleteContact(req.params.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
