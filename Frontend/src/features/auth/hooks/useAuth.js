import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../auth.context.js";

import { login, register, logout, getMe } from "../services/auth.api";
import { getApiErrorMessage } from "../../apiError";

export const useAuth = () => {

    const context = useContext(AuthContext);
    const { user, setUser, loading, setLoading } = context;
    const [error, setError] = useState("");

    const handleLogin = async ({ email, password }) => {
        setLoading(true);
        setError("");
        try {
            const data = await login({ email, password });
            setUser(data.user);
            return data;
        } catch (err) {
            setError(await getApiErrorMessage(err, "Unable to sign in."));
            return null;
        } finally {
            setLoading(false);
        }
    };

    const handleRegister = async ({ username, email, password }) => {
        setLoading(true);
        setError("");
        try {
            const data = await register({ username, email, password });
            setUser(data.user);
            return data;
        } catch (err) {
            setError(await getApiErrorMessage(err, "Unable to create your account."));
            return null;
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = async () => {
        setLoading(true);
        setError("");
        try {
            const data = await logout();
            setUser(null);
            return data;
        } catch (err) {
            setError(await getApiErrorMessage(err, "Unable to sign out."));
            return null;
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const getAndSetUser = async () => {
            try {
                const data = await getMe();
                setUser(data.user);
            } catch {
                setUser(null);
            } finally {
                setLoading(false);
            }
        }

        getAndSetUser();
    },[setLoading, setUser])

    return { user, loading, error, handleLogin, handleRegister, handleLogout }
}