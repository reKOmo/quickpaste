"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.login = login;
const joi_1 = __importDefault(require("joi"));
const db = __importStar(require("../services/db.service"));
const axios_1 = __importDefault(require("axios"));
const tokens_service_1 = require("../services/tokens.service");
const axios_retry_1 = __importDefault(require("axios-retry"));
const loginData = joi_1.default.object({
    type: joi_1.default.string().valid("github").required(),
    token: joi_1.default.string().required()
});
function login(req, res) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a;
        const body = (_a = req.body) !== null && _a !== void 0 ? _a : {};
        const data = loginData.validate(body);
        if (data.error) {
            res.status(403).send({ ok: false, result: "Incorrect data format" });
            return;
        }
        let token = "";
        try {
            switch (data.value.type) {
                case "github":
                    token = yield loginGithub(data.value);
                    break;
            }
        }
        catch (err) {
            console.log(err);
            res.status(500).send(err);
            return;
        }
        res.send(token);
    });
}
function loginGithub(data) {
    return __awaiter(this, void 0, void 0, function* () {
        (0, axios_retry_1.default)(axios_1.default, {
            retries: 3
        });
        const res = yield (0, axios_1.default)({
            url: "https://api.github.com/user",
            method: "GET",
            headers: {
                "Authorization": `token ${data.token}`
            }
        });
        if (res.status !== 200) {
            throw new Error("Failed to login with github");
        }
        const userData = yield res.data;
        const username = userData.login;
        const userId = userData.id;
        // get data form db or add to db
        const extId = data.type + "/" + JSON.stringify(userId);
        const internalData = yield db.query("SELECT id FROM users WHERE ext_id = $1;", [extId]);
        let internalId = -1;
        if (internalData.rowCount == 0) {
            // create account
            internalId = yield createAccount(username, extId);
        }
        else {
            internalId = internalData.rows[0].id;
        }
        //TODO update data in db from github (like username)
        return (0, tokens_service_1.generateTempKey)(internalId);
    });
}
function createAccount(username_1) {
    return __awaiter(this, arguments, void 0, function* (username, extId = null) {
        const res = yield db.safeQuery("INSERT INTO users (username, ext_id) VALUES ($1::character varying, $2::character varying) returning id;", [username, extId]);
        const userId = res.rows[0].id;
        return userId;
    });
}
