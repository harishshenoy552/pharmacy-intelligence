import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useActions, actionRollup } from "./actionStore";
import {
  applySample,
  applyScenario,
  computeModel,
  initialState,
  type Scenario,
  type StateMap,
  type ValueModel,
} from "./valueModel";

type ValueCtx = {
  state: StateMap;
  scenario: Scenario;
  overlap: number;
  timeToRealize: number; // months to run-rate
  implCost: string;
  runCost: string;
  simpleMode: boolean;
  probabilistic: boolean;
  model: ValueModel;
  setInput: (id: string, patch: Partial<StateMap[string]>) => void;
  validateInput: (id: string, value: number) => void;
  unvalidateInput: (id: string) => void;
  setScenario: (s: Scenario) => void;
  setOverlap: (n: number) => void;
  setTimeToRealize: (n: number) => void;
  setImplCost: (s: string) => void;
  setRunCost: (s: string) => void;
  setSimpleMode: (b: boolean) => void;
  setProbabilistic: (b: boolean) => void;
  loadSample: () => void;
  reset: () => void;
};

const Ctx = createContext<ValueCtx | null>(null);

export function ValueProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StateMap>(() => initialState());
  const [scenario, setScenarioState] = useState<Scenario>("Base");
  const [overlap, setOverlap] = useState(0);
  const [timeToRealize, setTimeToRealize] = useState(9);
  const [implCost, setImplCost] = useState("");
  const [runCost, setRunCost] = useState("");
  const [simpleMode, setSimpleMode] = useState(false);
  const [probabilistic, setProbabilistic] = useState(false);

  const { items, disputes } = useActions();
  const realizedFromActions = useMemo(() => actionRollup(items, disputes).realized, [items, disputes]);

  const model = useMemo(
    () => computeModel({ state, overlap, simpleMode, realizedFromActions }),
    [state, overlap, simpleMode, realizedFromActions],
  );

  const setInput = useCallback((id: string, patch: Partial<StateMap[string]>) => {
    setState((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }, []);

  const validateInput = useCallback((id: string, value: number) => {
    setState((prev) => ({ ...prev, [id]: { ...prev[id], validated: true, validatedValue: value, low: value, base: value, high: value } }));
  }, []);

  const unvalidateInput = useCallback((id: string) => {
    setState((prev) => {
      const fresh = initialState()[id];
      return { ...prev, [id]: { ...fresh } };
    });
  }, []);

  const setScenario = useCallback((s: Scenario) => {
    setScenarioState(s);
    setState((prev) => applyScenario(prev, s));
  }, []);

  const loadSample = useCallback(() => setState((prev) => applySample(prev)), []);
  const reset = useCallback(() => {
    setState(initialState());
    setScenarioState("Base");
    setOverlap(0);
    setTimeToRealize(9);
    setImplCost("");
    setRunCost("");
  }, []);

  const value: ValueCtx = {
    state,
    scenario,
    overlap,
    timeToRealize,
    implCost,
    runCost,
    simpleMode,
    probabilistic,
    model,
    setInput,
    validateInput,
    unvalidateInput,
    setScenario,
    setOverlap,
    setTimeToRealize,
    setImplCost,
    setRunCost,
    setSimpleMode,
    setProbabilistic,
    loadSample,
    reset,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useValue() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useValue must be used within ValueProvider");
  return c;
}
