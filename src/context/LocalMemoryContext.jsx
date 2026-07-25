// src/context/LocalMemoryContext.jsx  (updated for healthcare Sentinel)
import React, { createContext, useContext, useReducer, useEffect } from "react";

const LOCAL_CONTEXT_KEY = "brahma.localContext.v1";
const AUDIT_KEY = "brahma.auditTrail.v1";

const initialState = {
  localContext: {
    ambientContext: { selectedLayer: "surface", vulnerability: "low" },
    contexts: [],
  },
  auditTrail: [],
};

const reducer = (state, action) => {
  switch (action.type) {
    case "ADD_AUDIT":
      return { ...state, auditTrail: [...state.auditTrail, action.payload].slice(-300) };
    case "SET_AMBIENT":
      return {
        ...state,
        localContext: {
          ...state.localContext,
          ambientContext: { ...state.localContext.ambientContext, ...action.payload },
        },
      };
    default:
      return state;
  }
};

export const LocalMemoryProvider = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    // Load from localStorage on mount
    try {
      const saved = localStorage.getItem(AUDIT_KEY);
      if (saved) {
        // hydrate if needed
      }
    } catch (e) {}
  }, []);

  const addAuditEvent = (action, details = {}) => {
    const entry = {
      timestamp: new Date().toISOString(),
      action,
      details,
    };
    dispatch({ type: "ADD_AUDIT", payload: entry });
    localStorage.setItem(AUDIT_KEY, JSON.stringify({ auditTrail: [...state.auditTrail, entry].slice(-300) }));
  };

  const setAmbientContext = (payload) => dispatch({ type: "SET_AMBIENT", payload });

  const value = {
    ...state,
    addAuditEvent,
    setAmbientContext,
    getAuditTrail: () => state.auditTrail,
  };

  return <LocalMemoryContext.Provider value={value}>{children}</LocalMemoryContext.Provider>;
};

const LocalMemoryContext = createContext(null);
export const useLocalMemory = () => useContext(LocalMemoryContext);