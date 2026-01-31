const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const userM = require("../models/users");
const { secretKey } = require("../config/config");

module.exports = {
  userLogin: async (req, res) => {
    try {
      if (!req.body.emailPhone || !req.body.password) {
        return res.status(400).json({ message: "Provide all Credentials" });
      }

      const loginType = isNaN(req.body.emailPhone) ? "email" : "phoneNo";
      const query = { [loginType]: req.body.emailPhone };

      const data = await userM.findOne(query);

      if (!data) {
        return res.status(401).json({ message: "Invalid Credentials2" });
      }

      const passMatch = await bcrypt.compare(req.body.password, data.password);

      if (!passMatch) {
        return res.status(401).json({ message: "Invalid Credentials1" });
      }

      const jwtData = {
        _id: data["_id"],
        fname: data["fname"],
        lname: data["lname"],
        email: data["email"],
        isAdmin: data["isAdmin"]
      };

      const token = jwt.sign({ user: jwtData }, secretKey);
      return res.status(200).json({ message: "Login Successful", token: token });
    } catch (err) {
      return res.status(400).send(err);
    }
  },

  userRegistration: async (req, res) => {
    try {
      const users = new userM();
      users.fname = req.body.fname;
      users.lname = req.body.lName;
      users.email = req.body.email;
      users.phoneNo = req.body.phoneNo;
      users.state = req.body.state;
      users.city = req.body.city;
      users.pincode = req.body.pincode;
      users.userType = req.body.user_type;
      users.createdOn = new Date();

      const hash = await bcrypt.hash(req.body.password, 10);
      users.password = hash;

      const data = await users.save();
      return res.status(200).json({ message: "User Added Successfully", id: data._id });
    } catch (err) {
      return res.status(400).send(err);
    }
  },

  userList: async (req, res) => {
    try {
      const data = await userM.find();
      return res.status(200).json({ message: "Success", data });
    } catch (err) {
      return res.status(400).json({ message: "Something Went Wrong", data: err });
    }
  },

  changePass: async (req, res) => {
    try {
      const user = await userM.findOne({ _id: req.body._id });

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const hash = await bcrypt.hash(req.body.password, 10);
      const resp = await userM.updateOne({ _id: req.body._id }, { password: hash });

      return res.status(200).json({ message: "Password Changed Successfully", id: resp });
    } catch (err) {
      return res.status(400).json({ message: "Something Went Wrong", data: err });
    }
  }
};
