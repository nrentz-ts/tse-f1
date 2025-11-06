import { useState, useEffect } from "react";
import { TextInput, CheckBoxInput } from "../Inputs/InputMenus";

export interface RotatingLiveboards {
  liveboard1Id: string;
  liveboard2Id: string;
  waitTimeSeconds: number;
  maxCycles: number;
  showDebugIndicator: boolean;
  expectedDataEvents: number;
}

export interface RotatingLiveboardsConfigProps {
  rotatingLiveboards: RotatingLiveboards;
  setRotatingLiveboards: (rotatingLiveboards: RotatingLiveboards) => void;
}

const RotatingLiveboardsConfig: React.FC<RotatingLiveboardsConfigProps> = ({
  rotatingLiveboards,
  setRotatingLiveboards,
}) => {
  // Local state for number inputs to allow typing
  const [waitTimeInput, setWaitTimeInput] = useState<string>(rotatingLiveboards.waitTimeSeconds.toString());
  const [maxCyclesInput, setMaxCyclesInput] = useState<string>(rotatingLiveboards.maxCycles.toString());
  const [expectedDataEventsInput, setExpectedDataEventsInput] = useState<string>((rotatingLiveboards.expectedDataEvents || 10).toString());

  // Update local state when props change (e.g., from settings reset)
  useEffect(() => {
    setWaitTimeInput(rotatingLiveboards.waitTimeSeconds.toString());
    setMaxCyclesInput(rotatingLiveboards.maxCycles.toString());
    setExpectedDataEventsInput((rotatingLiveboards.expectedDataEvents || 10).toString());
  }, [rotatingLiveboards.waitTimeSeconds, rotatingLiveboards.maxCycles, rotatingLiveboards.expectedDataEvents]);

  const handleWaitTimeChange = (value: string) => {
    setWaitTimeInput(value);
    // Only update if it's a valid number >= 1
    const numValue = parseInt(value, 10);
    if (!isNaN(numValue) && numValue >= 1) {
      setRotatingLiveboards({
        ...rotatingLiveboards,
        waitTimeSeconds: numValue,
      });
    }
  };

  const handleWaitTimeBlur = () => {
    const numValue = parseInt(waitTimeInput, 10);
    if (isNaN(numValue) || numValue < 1) {
      // Reset to current valid value
      setWaitTimeInput(rotatingLiveboards.waitTimeSeconds.toString());
    }
  };

  const handleMaxCyclesChange = (value: string) => {
    setMaxCyclesInput(value);
    // Allow -1, empty string, or valid numbers
    if (value === "" || value === "-") {
      return; // Allow typing -1
    }
    const numValue = parseInt(value, 10);
    if (!isNaN(numValue) && (numValue === -1 || numValue >= 1)) {
      setRotatingLiveboards({
        ...rotatingLiveboards,
        maxCycles: numValue,
      });
    }
  };

  const handleMaxCyclesBlur = () => {
    const numValue = parseInt(maxCyclesInput, 10);
    if (isNaN(numValue) || (numValue !== -1 && numValue < 1)) {
      // Reset to current valid value
      setMaxCyclesInput(rotatingLiveboards.maxCycles.toString());
    }
  };

  const handleExpectedDataEventsChange = (value: string) => {
    setExpectedDataEventsInput(value);
    // Only update if it's a valid number >= 1
    const numValue = parseInt(value, 10);
    if (!isNaN(numValue) && numValue >= 1) {
      setRotatingLiveboards({
        ...rotatingLiveboards,
        expectedDataEvents: numValue,
      });
    }
  };

  const handleExpectedDataEventsBlur = () => {
    const numValue = parseInt(expectedDataEventsInput, 10);
    if (isNaN(numValue) || numValue < 1) {
      // Reset to current valid value
      setExpectedDataEventsInput((rotatingLiveboards.expectedDataEvents || 10).toString());
    }
  };

  return (
    <div className="bg-white flex flex-col space-y-4 rounded-lg p-4">
      <div className="flex flex-row w-full justify-between items-center mb-2">
        <div className="flex flex-col">
          <h2 className="text-xl font-bold text-slate-700">Rotating Liveboards Configuration</h2>
          <p className="text-sm text-slate-500">Configure the liveboards that rotate on the home page</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TextInput
          label="Liveboard 1 ID"
          value={rotatingLiveboards.liveboard1Id}
          placeholder="Enter liveboard UUID"
          setValue={(value) =>
            setRotatingLiveboards({ ...rotatingLiveboards, liveboard1Id: value })
          }
        />

        <TextInput
          label="Liveboard 2 ID"
          value={rotatingLiveboards.liveboard2Id}
          placeholder="Enter liveboard UUID"
          setValue={(value) =>
            setRotatingLiveboards({ ...rotatingLiveboards, liveboard2Id: value })
          }
        />

        <div className="flex flex-col">
          <label className="font-bold">Wait Time (seconds)</label>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            className="border-2 border-gray-200 w-64 text-md bg-slate-50 p-1 h-8 rounded-lg"
            value={waitTimeInput}
            onChange={(e) => handleWaitTimeChange(e.target.value)}
            onBlur={handleWaitTimeBlur}
          />
          <p className="text-xs text-slate-500 mt-1">Minimum: 1 second</p>
        </div>

        <div className="flex flex-col">
          <label className="font-bold">Max Cycles (debug)</label>
          <input
            type="text"
            inputMode="numeric"
            className="border-2 border-gray-200 w-64 text-md bg-slate-50 p-1 h-8 rounded-lg"
            value={maxCyclesInput}
            onChange={(e) => handleMaxCyclesChange(e.target.value)}
            onBlur={handleMaxCyclesBlur}
          />
          <p className="text-xs text-slate-500 mt-1">Set to -1 for infinite loops, or a positive number</p>
        </div>

        <div className="flex flex-col">
          <label className="font-bold">Expected Data Events</label>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            className="border-2 border-gray-200 w-64 text-md bg-slate-50 p-1 h-8 rounded-lg"
            value={expectedDataEventsInput}
            onChange={(e) => handleExpectedDataEventsChange(e.target.value)}
            onBlur={handleExpectedDataEventsBlur}
          />
          <p className="text-xs text-slate-500 mt-1">Number of Data events to wait for before swapping. Each visualization/widget in your liveboard fires one Data event, so set this to match the number of visualizations you have (minimum: 1)</p>
        </div>

        <CheckBoxInput
          label="Show Debug Indicator"
          value={rotatingLiveboards.showDebugIndicator}
          setValue={(value) =>
            setRotatingLiveboards({ ...rotatingLiveboards, showDebugIndicator: value })
          }
        />
      </div>
    </div>
  );
};

export default RotatingLiveboardsConfig;

