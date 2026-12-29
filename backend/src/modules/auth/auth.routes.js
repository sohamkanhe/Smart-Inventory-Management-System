const express = require('express');
const asyncHandler = require('../../utils/asyncHandler');
const validate = require('../../middleware/validate');
const { authenticate, requireRole } = require('../../middleware/auth');
const { loginSchema, registerSchema } = require('./auth.schema');
const authService = require('./auth.service');

const router = express.Router();

router.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const data = await authService.login(req.body);
    res.json({ success: true, data });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await authService.getCurrentUser(req.user.id);
    res.json({ success: true, data: user });
  })
);

router.post(
  '/register',
  authenticate,
  requireRole('admin'),
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const user = await authService.registerUser(req.body);
    res.status(201).json({ success: true, data: user });
  })
);

router.get(
  '/users',
  authenticate,
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const users = await authService.listUsers();
    res.json({ success: true, data: users });
  })
);

module.exports = router;
