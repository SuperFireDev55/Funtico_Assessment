const mongoose = require('mongoose');
var Grid = require('gridfs-stream');

const helpers = require('../providers/helper');
var propertyType = require('../models/propertyTypes');
var Property = require('../models/property');

var gfs;
var conn = mongoose.connection;
conn.on('connected', () => {
  gfs = Grid(conn.db, mongoose.mongo);
  gfs.collection('imageMeta');
});

module.exports = {
  propertyTypeList: async (req, res) => {
    try {
      const result = await propertyType.find({ is_active: true });
      return res.status(200).json(result);
    } catch (err) {
      return res.status(400).send(err);
    }
  },

  addPropertyType: async (req, res) => {
    try {
      var proptyp = new propertyType();
      proptyp.title = req.body.title;
      proptyp.type = req.body.type;
      proptyp.createdOn = Date.now();

      const result = await proptyp.save();
      return res.status(200).json({ message: 'Property type added successfully', id: result._id });
    } catch (err) {
      return res.status(400).send(err);
    }
  },

  addNewProperty: async (req, res) => {
    let imgs = [];
    try {
      if (req.files && req.files.length)
        req.files.forEach(ele => imgs.push(ele.filename))
      var slug = await helpers.slugGenerator(req.body.title, 'title', 'property');
      req.body.slug = slug;
      req.body.type = req.body.Proptype;
      req.body.cornrPlot = req.body.cornrPlot ? true : false;
      req.body.images = imgs;
      req.body.imgPath = 'properties';
      if (!req.body.isSociety) {
        req.body.flatNo = '';
        req.body.societyName = '';
      }
      const prop = new Property(req.body);
      const result = await prop.save();

      if (result && result._id && result.slug)
        res.status(200).json({ result, message: "Your property has been successfully posted" });
      else throw new Error('Something Went Wrong');
    }
    catch (err) {
      console.log({ err });
      res.status(400).json({ message: err.message });
    }
  },

  getUserList: async (req, res) => {
    try {
      const userId = req.params.userId;
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }
      const result = await Property.find({ isActive: true, userId: userId })
        .populate('city', 'name')
        .populate('state', 'name')
        .populate('type', 'title');
      return res.status(200).json(result);
    } catch (err) {
      return res.status(400).send(err);
    }
  },

  getSingleProperty: async (req, res) => {
    try {
      var result = await Property.findOne({ slug: req.params.propertySlug })
        .populate('city', 'name')
        .populate('state', 'name')
        .populate('type', 'title');

      var files = [];
      if (result && result.images.length) {
        files = await gfs.files.find({ filename: { $in: result.images } }).toArray();
      }
      if (result) res.status(200).json({ result, files });
      else throw new Error('Something Went Wrong');
    }
    catch (err) {
      res.status(400).json({ message: err.message });
    }

  },

  getFullList: async (req, res) => {
    try {
      const result = await Property.find({ isActive: true })
        .populate('city', 'name')
        .populate('state', 'name')
        .populate('type', 'title')
        .populate('userId', 'fname lname');
      return res.status(200).json(result);
    } catch (err) {
      return res.status(400).send(err);
    }
  },

  markAsSold: async (req, res) => {
    try {
      const result = await Property.updateOne({ slug: req.params.propertySlug }, { status: req.body.status });
      console.log({ result });
      if (result && result.modifiedCount === 1) res.status(200).json({ result, message: "Property has been updated Successfully" });
      else throw new Error('Error in updating property');
    }
    catch (err) {
      res.status(400).json({ message: err.message });
    }
  },

  filterProperties: async (req, res) => {
    try {
      var query = { isActive: true };

      // Validate and sanitize query parameters
      if (req.query.propertyFor) {
        const validPropertyFor = ['sell', 'rent'];
        const propertyForValues = req.query.propertyFor.split(",").filter(v => validPropertyFor.includes(v));
        if (propertyForValues.length > 0) {
          query['propertyFor'] = { $in: propertyForValues };
        }
      }
      if (req.query.type) {
        const typeValues = req.query.type.split(",").filter(v => mongoose.Types.ObjectId.isValid(v));
        if (typeValues.length > 0) {
          query['type'] = { $in: typeValues };
        }
      }
      if (req.query.city) {
        const cityValues = req.query.city.split(",").filter(v => mongoose.Types.ObjectId.isValid(v));
        if (cityValues.length > 0) {
          query['city'] = { $in: cityValues };
        }
      }
      if (req.query.userId && mongoose.Types.ObjectId.isValid(req.query.userId)) {
        query['userId'] = req.query.userId;
      }
      if (req.query.notUserId && mongoose.Types.ObjectId.isValid(req.query.notUserId)) {
        query['userId'] = { $ne: req.query.notUserId };
      }
      if (req.query.status) {
        const validStatuses = ['available', 'sold', 'rented', 'expired'];
        const statusValues = req.query.status.split(",").filter(v => validStatuses.includes(v));
        if (statusValues.length > 0) {
          query['status'] = { $in: statusValues };
        }
      }
      console.log({ query });
      const result = await Property.find(query)
        .populate('city', 'name')
        .populate('state', 'name')
        .populate('type', 'title')
        .populate('userId', 'fname lname');
      return res.status(200).json(result);
    } catch (err) {
      return res.status(400).send(err);
    }
  },

  testController: async (req, res) => {
    const testData = await Property.find({ updatedOn: { $gte: '2019-04-01' } })
    console.log({ testData });
    return res.send(testData);
  },

  showGFSImage: async (req, res) => {
    try {
      const file = await gfs.files.findOne({ filename: req.params.filename });
      if (!file || file.length === 0) {
        return res.status(404).json({
          err: 'No file exists'
        });
      }
      if (file.contentType === 'image/jpeg' || file.contentType === 'image/png') {
        const readstream = gfs.createReadStream(file.filename);
        readstream.pipe(res);
      } else {
        res.status(404).json({
          err: 'Not an image'
        });
      }
    } catch (err) {
      return res.status(404).json({ err: 'No file exists' });
    }
  }
}
