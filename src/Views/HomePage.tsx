import React, { useState, useEffect, useRef } from "react";
import { Page, SettingsContext, UserContext } from "../App";
import { ThoughtSpotObject } from "../Settings/ThoughtSpotObjectConfiguration";
import { LiveboardEmbed, useEmbedRef } from "@thoughtspot/visual-embed-sdk/react";

interface HomePageViewProps {
  setSpotterPrompt: (prompt: string) => void;
  setShowSpotter: (show: boolean) => void;
  setSelectedPage: (page: Page) => void;
  setThoughtSpotObject: (thoughtSpotObject: ThoughtSpotObject) => void;
}

// Inner component that uses hooks
const RotatingLiveboardsContent: React.FC<{
  lb1: string;
  lb2: string;
  wait_time: number;
  maxCycles: number;
  showDebugIndicator: boolean;
  settings: any;
  user: any;
}> = ({ lb1, lb2, wait_time, maxCycles, showDebugIndicator, settings, user }) => {
  // Pre-render IDs - must match between pre-rendered and rendered components
  const lb1PreRenderId = "pre-render-lb1";
  const lb2PreRenderId = "pre-render-lb2";
  
  // Embed refs for pre-rendering
  const lb1PreRenderRef = useEmbedRef<typeof LiveboardEmbed>();
  const lb2PreRenderRef = useEmbedRef<typeof LiveboardEmbed>();
  
  // State management
  const [visibleLiveboard, setVisibleLiveboard] = useState<"lb1" | "lb2">("lb1");
  const isMountedRef = useRef<boolean>(true);
  const waitTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const cycleCountRef = useRef<number>(0);
  
  // Pre-render both liveboards after they mount
  useEffect(() => {
    // Wait a bit for refs to be available
    const timer = setTimeout(() => {
      // Pre-render LB1
      if (lb1PreRenderRef.current) {
        lb1PreRenderRef.current.preRender(false, false).catch((err) => {
          console.error("Error pre-rendering LB1:", err);
        });
      }
      
      // Pre-render LB2
      if (lb2PreRenderRef.current) {
        lb2PreRenderRef.current.preRender(false, false).catch((err) => {
          console.error("Error pre-rendering LB2:", err);
        });
      }
    }, 100);
    
    return () => clearTimeout(timer);
  }, [lb1PreRenderRef, lb2PreRenderRef]);
  
  // Simplified rotation cycle logic - no reload needed since everything is pre-rendered
  useEffect(() => {
    isMountedRef.current = true;
    
    const swapToLb2 = () => {
      if (!isMountedRef.current) return;
      
      const currentCycle = cycleCountRef.current + 1;
      console.log(`[CYCLE ${currentCycle}] Swapping to LB2`);
      setVisibleLiveboard("lb2");
      
      // Schedule next swap
      waitTimeoutRef.current = setTimeout(() => {
        if (!isMountedRef.current) return;
        swapToLb1();
      }, wait_time);
    };
    
    const swapToLb1 = () => {
      if (!isMountedRef.current) return;
      
      const currentCycle = cycleCountRef.current + 1;
      console.log(`[CYCLE ${currentCycle}] Swapping to LB1`);
      setVisibleLiveboard("lb1");
      
      // Increment cycle count after completing one full cycle (lb1 -> lb2 -> lb1)
      cycleCountRef.current += 1;
      console.log(`[CYCLE ${cycleCountRef.current}] COMPLETED FULL CYCLE`);
      
      // Schedule next swap or stop if maxCycles reached
      if (maxCycles === -1 || cycleCountRef.current < maxCycles) {
        console.log(`[CYCLE ${cycleCountRef.current}] Continuing to next cycle`);
        waitTimeoutRef.current = setTimeout(() => {
          if (!isMountedRef.current) return;
          swapToLb2();
        }, wait_time);
      } else {
        console.log(`[CYCLE ${cycleCountRef.current}] Reached max cycles (${maxCycles}). Stopping rotation.`);
      }
    };
    
    // Start the rotation cycle after initial wait
    console.log("[INIT] Starting rotation - initial wait", wait_time, "ms before first cycle");
    const initialTimeout = setTimeout(() => {
      console.log("[INIT] Starting CYCLE 1");
      swapToLb2();
    }, wait_time);
    
    return () => {
      isMountedRef.current = false;
      if (initialTimeout) {
        clearTimeout(initialTimeout);
      }
      if (waitTimeoutRef.current) {
        clearTimeout(waitTimeoutRef.current);
      }
    };
  }, [wait_time, maxCycles]);
  
  return (
    <div className="min-h-screen" style={{ backgroundColor: settings.style.backgroundColor }}>
      {/* Header Section - Light Theme with Brand Accents */}
      <section className="pt-8 pb-2" style={{ backgroundColor: settings.style.backgroundColor }}>
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-2">
            <h1 className="text-3xl font-bold mb-2" style={{ color: settings.style.textColor }}>Welcome back, {user.name}</h1>
            <p className="text-gray-600">Live Analytics</p>
          </div>
        </div>
      </section>

      {/* Pre-rendered Liveboards - Hidden but fully loaded */}
      <div style={{ position: "absolute", left: "-9999px", top: "-9999px", width: "1px", height: "1px", overflow: "hidden" }}>
        <LiveboardEmbed
          ref={lb1PreRenderRef}
          liveboardId={lb1}
          preRenderId={lb1PreRenderId}
          frameParams={{ width: "100%", height: "600px" }}
          isLiveboardCompactHeaderEnabled={true}
        />
        <LiveboardEmbed
          ref={lb2PreRenderRef}
          liveboardId={lb2}
          preRenderId={lb2PreRenderId}
          frameParams={{ width: "100%", height: "600px" }}
          isLiveboardCompactHeaderEnabled={true}
        />
      </div>

      {/* Main Content - Analytics Dashboard */}
      <section className="pb-8 pt-0" style={{ backgroundColor: settings.style.backgroundColor }}>
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          {/* Debug: Current Liveboard */}
          {showDebugIndicator && (
            <div className="text-sm font-mono text-gray-500 mb-2">
              Current: {visibleLiveboard}
            </div>
          )}
          {/* Rotating Liveboard Embeds */}
          <div className="mb-6 relative" style={{ height: "600px" }}>
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              {/* Liveboard 1 */}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: "100%",
                  opacity: visibleLiveboard === "lb1" ? 1 : 0.01,
                  pointerEvents: visibleLiveboard === "lb1" ? "auto" : "none",
                  zIndex: visibleLiveboard === "lb1" ? 2 : 1,
                  willChange: "opacity",
                  transition: "opacity 0.3s ease-in-out",
                }}
              >
                <LiveboardEmbed
                  liveboardId={lb1}
                  frameParams={{ width: "100%", height: "600px" }}
                  isLiveboardCompactHeaderEnabled={true}
                />
              </div>
              
              {/* Liveboard 2 */}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: "100%",
                  opacity: visibleLiveboard === "lb2" ? 1 : 0.01,
                  pointerEvents: visibleLiveboard === "lb2" ? "auto" : "none",
                  zIndex: visibleLiveboard === "lb2" ? 2 : 1,
                  willChange: "opacity",
                  transition: "opacity 0.3s ease-in-out",
                }}
              >
                <LiveboardEmbed
                  liveboardId={lb2}
                  frameParams={{ width: "100%", height: "600px" }}
                  isLiveboardCompactHeaderEnabled={true}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

const HomePageView: React.FC<HomePageViewProps> = ({
  setSpotterPrompt,
  setShowSpotter,
  setSelectedPage,
  setThoughtSpotObject,
}) => {
  return (
    <SettingsContext.Consumer>
      {({ settings }) => {
        // Get configuration from settings
        const rotatingConfig = settings.rotatingLiveboards || {
          liveboard1Id: "31861b88-268d-46cc-8071-e251b0e50ea0",
          liveboard2Id: "6c30ad69-bbd8-47e2-8057-d15e0cc928e2",
          waitTimeSeconds: 10,
          maxCycles: 1,
          showDebugIndicator: false,
        };
        
        const lb1 = rotatingConfig.liveboard1Id;
        const lb2 = rotatingConfig.liveboard2Id;
        const wait_time = rotatingConfig.waitTimeSeconds * 1000; // Convert seconds to milliseconds
        const maxCycles = rotatingConfig.maxCycles;
        const showDebugIndicator = rotatingConfig.showDebugIndicator;
        
        return (
          <UserContext.Consumer>
            {({ user }) => (
              <RotatingLiveboardsContent
                lb1={lb1}
                lb2={lb2}
                wait_time={wait_time}
                maxCycles={maxCycles}
                showDebugIndicator={showDebugIndicator}
                settings={settings}
                user={user}
              />
            )}
          </UserContext.Consumer>
        );
      }}
    </SettingsContext.Consumer>
  );
};

export default HomePageView;
