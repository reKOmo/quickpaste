"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.auth = auth;
exports.generate = generate;
const Tokens_interface_1 = require("../models/Tokens.interface");
const tokens_service_1 = require("../services/tokens.service");
function getRequestToken(req) {
    if (req.headers["authorization"]) {
        const frags = req.headers["authorization"].split(" ");
        if (frags.length != 2 || frags[0] !== "ApiKey")
            return undefined;
        return frags[1];
    }
    else if (req.cookies["quickpaste_auth"]) {
        return req.cookies["quickpaste_auth"];
    }
    return undefined;
}
function auth(req, res) {
    return __awaiter(this, void 0, void 0, function* () {
        const key = getRequestToken(req);
        if (key == undefined) {
            res.status(401).end();
            return;
        }
        try {
            const { userId } = yield (0, tokens_service_1.authToken)(key);
            res.setHeader("Authorization", userId).end();
        }
        catch (err) {
            console.log(err);
            res.status(403).end();
            return;
        }
        // res.send(payload);
    });
}
function generate(req, res) {
    return __awaiter(this, void 0, void 0, function* () {
        const header = req.headers["authorization"];
        if (header) {
            const tempToken = header.split(" ")[1];
            try {
                const { userId, accountType } = yield (0, tokens_service_1.authToken)(tempToken);
                if (accountType === Tokens_interface_1.TokenTypes.TMP) {
                    try {
                        const permaToken = yield (0, tokens_service_1.generatePermaKey)(userId);
                        res.send({ ok: true, result: permaToken });
                    }
                    catch (err) {
                        res.status(500).send({ ok: false, result: "Internal server error" });
                    }
                }
                else {
                    res.status(401).end();
                }
            }
            catch (err) {
                res.status(401).send({ ok: false, result: "Invalid api key" });
            }
        }
        else {
            const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
            const key = (0, tokens_service_1.generateGuestKey)(ip);
            res.send({ ok: true, result: key });
        }
    });
}
