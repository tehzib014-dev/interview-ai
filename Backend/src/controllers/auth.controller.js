const userModel = require('../models/user.model');
const blacklistTokenModel = require('../models/blacklist.model');
const bcrypt = require('bcryptjs');
const { registerSchema, loginSchema } = require("../validation/auth.validation");
const {
    createAuthToken,
    getAuthCookieOptions,
    getAuthCookieClearOptions
} = require("../utils/authToken");

function sendValidationError(res, validationResult) {
    return res.status(400).json({
        message: "Validation failed",
        errors: validationResult.error.issues.map((issue) => ({
            field: issue.path[0] ?? "body",
            message: issue.message
        }))
    });
}

/**
 * @name registerUserController
 * @description Register a new user, expects username, email, and password in the request body
 * @access Public
 */
async function registerUserController(req, res) {
    const validationResult = registerSchema.safeParse(req.body);

    if (!validationResult.success) {
        return sendValidationError(res, validationResult);
    }

    const { username, email, password } = validationResult.data;

    const ifUserAlreadyExist = await userModel.findOne({
        $or: [{username},{email}]
    })

    if (ifUserAlreadyExist){
        /* isUserAlreadyExist.username == username */
        return res.status(400).json({
            message: "Account already exists with this email address or username"
        })
    }

    const hash = await bcrypt.hash(password,10);

    const user = await userModel.create({
        username,
        email,
        password : hash
    })

    const token = createAuthToken(user._id);

    res.cookie("token", token, getAuthCookieOptions());

    res.status(201).json({
        message: "User registered successfully",
        user: {
            id: user._id,
            username: user.username,
            email: user.email
        }
    })
};


/**
 * @name loginUserController
 * @description Login a user, expects email and password in the request body
 * @access Public
 */
async function loginUserController(req, res) {

    const validationResult = loginSchema.safeParse(req.body);

    if (!validationResult.success) {
        return sendValidationError(res, validationResult);
    }

    const { email, password } = validationResult.data;

    const user = await userModel.findOne({email});

    if(!user){
        return res.status(400).json({
            message: "Invalid email or password"
        })
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if(!isPasswordValid){
        return res.status(400).json({
            message: "Invalid email or password"
        })
    }

    const token = createAuthToken(user._id);

    res.cookie("token", token, getAuthCookieOptions());

    res.status(200).json({
        message: "User LoggedIn successfully",
        user: {
            id: user._id,
            username: user.username,
            email: user.email
        }
    })


}


/**
 * @name logoutUserController
 * @description Revoke the active token and clear the authentication cookie
 * @access Private
 */

async function logoutUserController(req, res) {
    try {
        await blacklistTokenModel.create({
            tokenHash: req.authTokenHash,
            expiresAt: req.authTokenExpiresAt
        });
    } catch (error) {
        if (error.code !== 11000) {
            return res.status(500).json({
                message: "Unable to log out."
            });
        }
    }

    res.clearCookie("token", getAuthCookieClearOptions());

    res.status(200).json({
        message: "User logged out successfully"
    });
}

/**
 * @name getMeController
 * @description Get the current logged-in user details.
 * @access Private
 */

async function getMeController(req, res) {
    const user = await userModel.findById(req.user.id);

    res.status(200).json({
        user: {
            id: user._id,
            username: user.username,
            email: user.email
        },
        message: "User details fetched successfully"
    })
}

module.exports = {
    registerUserController,
    loginUserController,
    logoutUserController,
    getMeController
};