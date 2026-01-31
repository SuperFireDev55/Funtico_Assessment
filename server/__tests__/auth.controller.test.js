const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

require('./setup');

jest.mock('../config/config', () => ({
  secretKey: 'test-secret-key',
  localDB: 'mongodb://localhost/test'
}));

const User = require('../models/users');
const authController = require('../controllers/auth.controller');

describe('Auth Controller', () => {
  describe('userRegistration', () => {
    it('should register a new user', async () => {
      const req = {
        body: {
          fname: 'Mike',
          lName: 'Wilson',
          email: 'mike@example.com',
          phoneNo: '5551234567',
          password: 'testpass123',
          state: new mongoose.Types.ObjectId(),
          city: new mongoose.Types.ObjectId(),
          pincode: '90210',
          user_type: 1
        }
      };

      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
        send: jest.fn()
      };

      await authController.userRegistration(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'User Added Successfully'
        })
      );

      const user = await User.findOne({ email: 'mike@example.com' });
      expect(user).toBeTruthy();
      expect(user.fname).toBe('Mike');
    });

    it('should hash password', async () => {
      const req = {
        body: {
          fname: 'Sarah',
          lName: 'Jones',
          email: 'sarah@example.com',
          phoneNo: '5559876543',
          password: 'mypass',
          state: new mongoose.Types.ObjectId(),
          city: new mongoose.Types.ObjectId(),
          pincode: '10001',
          user_type: 1
        }
      };

      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
        send: jest.fn()
      };

      await authController.userRegistration(req, res);

      const user = await User.findOne({ email: 'sarah@example.com' });
      expect(user.password).not.toBe('mypass');
      const isMatch = await bcrypt.compare('mypass', user.password);
      expect(isMatch).toBe(true);
    });
  });

  describe('userLogin', () => {
    beforeEach(async () => {
      const hash = await bcrypt.hash('password123', 10);
      await User.create({
        fname: 'Bob',
        lname: 'Smith',
        email: 'bob@example.com',
        phoneNo: '5550001111',
        password: hash,
        state: new mongoose.Types.ObjectId(),
        city: new mongoose.Types.ObjectId()
      });
    });

    it('should login with valid creds', async () => {
      const req = {
        body: {
          emailPhone: 'bob@example.com',
          password: 'password123'
        }
      };

      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
        send: jest.fn()
      };

      await authController.userLogin(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Login Successful',
          token: expect.any(String)
        })
      );
    });

    it('should reject wrong password', async () => {
      const req = {
        body: {
          emailPhone: 'bob@example.com',
          password: 'wrongpass'
        }
      };

      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
        send: jest.fn()
      };

      await authController.userLogin(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should reject unknown user', async () => {
      const req = {
        body: {
          emailPhone: 'unknown@example.com',
          password: 'anypass'
        }
      };

      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
        send: jest.fn()
      };

      await authController.userLogin(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should reject empty fields', async () => {
      const req = {
        body: {
          emailPhone: '',
          password: ''
        }
      };

      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };

      await authController.userLogin(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('userList', () => {
    beforeEach(async () => {
      await User.create([
        { fname: 'Alice', lname: 'Brown', email: 'alice@example.com', phoneNo: '5551112222', password: 'hash1' },
        { fname: 'Charlie', lname: 'Davis', email: 'charlie@example.com', phoneNo: '5553334444', password: 'hash2' }
      ]);
    });

    it('should return users', async () => {
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };

      await authController.userList(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Success',
          data: expect.any(Array)
        })
      );
    });
  });

  describe('changePass', () => {
    let userId;

    beforeEach(async () => {
      const hash = await bcrypt.hash('oldpass', 10);
      const user = await User.create({
        fname: 'Dave',
        lname: 'Miller',
        email: 'dave@example.com',
        phoneNo: '5556667777',
        password: hash
      });
      userId = user._id;
    });

    it('should update password', async () => {
      const req = {
        body: {
          _id: userId,
          password: 'newpass123'
        }
      };

      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };

      await authController.changePass(req, res);

      expect(res.status).toHaveBeenCalledWith(200);

      const user = await User.findById(userId);
      const isMatch = await bcrypt.compare('newpass123', user.password);
      expect(isMatch).toBe(true);
    });
  });
});
