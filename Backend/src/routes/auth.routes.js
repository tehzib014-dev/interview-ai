const express = require("express");
const authController = require("../controllers/auth.controller");
const authMiddleware = require("../middlewares/auth.middleware")
const { loginLimiter, registrationLimiter } = require("../middlewares/rateLimit.middleware");

const authRouter = express.Router();

/**
 * @route POST /api/auth/register
 * @description Register a new user
 * @access Public
 */
authRouter.post("/register", registrationLimiter, authController.registerUserController);

/**
 * @route POST /api/auth/login
 * @description login user with email and password
 * @access Public
 */
authRouter.post("/login", loginLimiter, authController.loginUserController);

/**
 * @route POST /api/auth/logout
 * @description revokes the active token and clears the token cookie
 * @access Private
 */
authRouter.post("/logout", authMiddleware.authUser, authController.logoutUserController);

/**
 * @route GET /api/auth/get-me
 * @description Get the current logged-in user details
 * @access Private
 */
authRouter.get("/get-me",authMiddleware.authUser, authController.getMeController);

module.exports = authRouter;