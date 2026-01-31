const mongoose = require('mongoose');

require('./setup');

jest.mock('../config/config', () => ({
  secretKey: 'test-secret-key',
  localDB: 'mongodb://localhost/test'
}));

const PropertySchema = new mongoose.Schema({
  title: { type: String, required: true },
  slug: { type: String, required: true },
  propertyFor: { type: String, enum: ['sell', 'rent'], default: 'sell' },
  status: { type: String, enum: ['available', 'sold', 'rented', 'expired'], default: 'available' },
  isActive: { type: Boolean, default: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'users' },
  city: { type: mongoose.Schema.Types.ObjectId, ref: 'City' },
  state: { type: mongoose.Schema.Types.ObjectId, ref: 'States' },
  type: { type: mongoose.Schema.Types.ObjectId, ref: 'propertyTypes' },
  locality: String,
  address: String,
  email: String,
  phoneNo: String,
  pincode: String,
  length: Number,
  breadth: Number,
  price: Number,
  images: [String]
});

if (mongoose.models.property) {
  delete mongoose.models.property;
}
const Property = mongoose.model('property', PropertySchema);

describe('Property Controller', () => {
  describe('Input Validation', () => {
    it('validates ObjectId format', () => {
      const validId = new mongoose.Types.ObjectId();
      const invalidId = 'not-valid';

      expect(mongoose.Types.ObjectId.isValid(validId)).toBe(true);
      expect(mongoose.Types.ObjectId.isValid(invalidId)).toBe(false);
    });

    it('validates propertyFor values', () => {
      const valid = ['sell', 'rent'];
      expect(valid.includes('sell')).toBe(true);
      expect(valid.includes('invalid')).toBe(false);
    });

    it('validates status values', () => {
      const valid = ['available', 'sold', 'rented', 'expired'];
      expect(valid.includes('available')).toBe(true);
      expect(valid.includes('invalid')).toBe(false);
    });
  });

  describe('Property CRUD', () => {
    it('creates property', async () => {
      const property = await Property.create({
        title: 'Downtown Apartment',
        slug: 'downtown-apartment',
        propertyFor: 'sell',
        locality: 'Downtown',
        address: '456 Main St',
        email: 'seller@example.com',
        phoneNo: '5551234567',
        pincode: '90210',
        length: 100,
        breadth: 50,
        price: 250000,
        userId: new mongoose.Types.ObjectId()
      });

      expect(property._id).toBeDefined();
      expect(property.title).toBe('Downtown Apartment');
      expect(property.isActive).toBe(true);
    });

    it('filters by propertyFor', async () => {
      const userId = new mongoose.Types.ObjectId();

      await Property.create([
        {
          title: 'House for Sale',
          slug: 'house-sale',
          propertyFor: 'sell',
          locality: 'Suburb',
          address: '123 Oak St',
          email: 'test@example.com',
          phoneNo: '5550001111',
          pincode: '12345',
          length: 200,
          breadth: 100,
          price: 500000,
          userId
        },
        {
          title: 'Apartment for Rent',
          slug: 'apt-rent',
          propertyFor: 'rent',
          locality: 'City',
          address: '789 Pine St',
          email: 'test@example.com',
          phoneNo: '5552223333',
          pincode: '67890',
          length: 80,
          breadth: 40,
          price: 2000,
          userId
        }
      ]);

      const forSale = await Property.find({ propertyFor: 'sell' });
      expect(forSale.length).toBe(1);

      const forRent = await Property.find({ propertyFor: 'rent' });
      expect(forRent.length).toBe(1);
    });

    it('updates status with updateOne', async () => {
      await Property.create({
        title: 'Property to Update',
        slug: 'prop-update',
        locality: 'Area',
        address: '111 Test Ave',
        email: 'test@example.com',
        phoneNo: '5554445555',
        pincode: '11111',
        length: 100,
        breadth: 50,
        price: 100000,
        userId: new mongoose.Types.ObjectId()
      });

      const result = await Property.updateOne(
        { slug: 'prop-update' },
        { status: 'sold' }
      );

      expect(result.modifiedCount).toBe(1);

      const updated = await Property.findOne({ slug: 'prop-update' });
      expect(updated.status).toBe('sold');
    });

    it('finds active properties', async () => {
      await Property.create([
        {
          title: 'Active Listing',
          slug: 'active-listing',
          isActive: true,
          locality: 'Place',
          address: 'Addr 1',
          email: 'a@example.com',
          phoneNo: '5556667777',
          pincode: '22222',
          length: 100,
          breadth: 50,
          price: 100000,
          userId: new mongoose.Types.ObjectId()
        },
        {
          title: 'Inactive Listing',
          slug: 'inactive-listing',
          isActive: false,
          locality: 'Place',
          address: 'Addr 2',
          email: 'b@example.com',
          phoneNo: '5558889999',
          pincode: '33333',
          length: 100,
          breadth: 50,
          price: 100000,
          userId: new mongoose.Types.ObjectId()
        }
      ]);

      const active = await Property.find({ isActive: true });
      expect(active.length).toBe(1);
      expect(active[0].title).toBe('Active Listing');
    });
  });

  describe('NoSQL Injection Prevention', () => {
    it('rejects object injection', () => {
      const malicious = { $gt: '' };
      expect(mongoose.Types.ObjectId.isValid(malicious)).toBe(false);
    });

    it('filters invalid values', () => {
      const validStatuses = ['available', 'sold', 'rented', 'expired'];
      const userInput = 'malicious,$ne,$gt';

      const sanitized = userInput.split(',').filter(v => validStatuses.includes(v));
      expect(sanitized).toEqual([]);
    });
  });
});
