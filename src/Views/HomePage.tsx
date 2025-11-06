import React, { useState, useEffect, useRef } from "react";
import { Page, SettingsContext, UserContext } from "../App";
import { ThoughtSpotObject } from "../Settings/ThoughtSpotObjectConfiguration";
import { LiveboardEmbed, useEmbedRef, HostEvent } from "@thoughtspot/visual-embed-sdk/react";
import { EmbedEvent } from "@thoughtspot/visual-embed-sdk";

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
  expectedDataEvents1: number;
  expectedDataEvents2: number;
  settings: any;
  user: any;
}> = ({ lb1, lb2, wait_time, maxCycles, showDebugIndicator, expectedDataEvents1, expectedDataEvents2, settings, user }) => {
  // Pre-render IDs - must match between pre-rendered and rendered components
  const lb1PreRenderId = "pre-render-lb1";
  const lb2PreRenderId = "pre-render-lb2";
  
  // Embed refs for pre-rendering
  const lb1PreRenderRef = useEmbedRef<typeof LiveboardEmbed>();
  const lb2PreRenderRef = useEmbedRef<typeof LiveboardEmbed>();
  
  // Embed refs for visible liveboards (for reloading and event listening)
  const lb1VisibleRef = useEmbedRef<typeof LiveboardEmbed>();
  const lb2VisibleRef = useEmbedRef<typeof LiveboardEmbed>();
  
  // State management
  const [visibleLiveboard, setVisibleLiveboard] = useState<"lb1" | "lb2">("lb1");
  const isMountedRef = useRef<boolean>(true);
  const waitTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const cycleCountRef = useRef<number>(0);
  
  // Refs to track data event counts (waiting for expected number of Data events)
  const lb1DataEventCountRef = useRef<number>(0);
  const lb2DataEventCountRef = useRef<number>(0);
  const waitingForLb1DataRef = useRef<boolean>(false);
  const waitingForLb2DataRef = useRef<boolean>(false);
  const initialLoadCompleteRef = useRef<boolean>(false);
  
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
  
  // Set up event listeners for EmbedEvent.Data to detect when data loading completes
  useEffect(() => {
    const handleLb1Data = () => {
      if (waitingForLb1DataRef.current && isMountedRef.current) {
        // Increment the event counter
        lb1DataEventCountRef.current += 1;
        console.log(`[EVENT] LB1 Data event ${lb1DataEventCountRef.current}/${expectedDataEvents1} received`);
        
        // Check if we've received all expected events
        if (lb1DataEventCountRef.current >= expectedDataEvents1) {
          console.log("[EVENT] LB1 all expected Data events received");
          waitingForLb1DataRef.current = false;
          lb1DataEventCountRef.current = 0; // Reset counter
          
          if (!initialLoadCompleteRef.current) {
            // This is the initial load - after lb1 data events complete, start the rotation cycle
            console.log("[INIT] LB1 initial load complete, starting rotation cycle");
            initialLoadCompleteRef.current = true;
            // Start the rotation cycle after wait_time
            waitTimeoutRef.current = setTimeout(() => {
              if (!isMountedRef.current) return;
              // Reload LB2 and wait for data
              if (lb2VisibleRef.current) {
                console.log("[CYCLE] Starting rotation - reloading LB2");
                lb2DataEventCountRef.current = 0; // Reset counter before waiting
                waitingForLb2DataRef.current = true;
                lb2VisibleRef.current.trigger(HostEvent.Reload).catch((err) => {
                  console.error("Error reloading LB2:", err);
                  waitingForLb2DataRef.current = false;
                  setVisibleLiveboard("lb2");
                });
              }
            }, wait_time);
          } else {
            // This is a cycle completion - swapping back to LB1
            console.log("[EVENT] Swapping to LB1");
            setVisibleLiveboard("lb1");
            // Increment cycle count after completing one full cycle (lb1 -> lb2 -> lb1)
            cycleCountRef.current += 1;
            console.log(`[CYCLE ${cycleCountRef.current}] COMPLETED FULL CYCLE`);
            
            // Schedule next swap or stop if maxCycles reached
            if (maxCycles === -1 || cycleCountRef.current < maxCycles) {
              console.log(`[CYCLE ${cycleCountRef.current}] Continuing to next cycle`);
              waitTimeoutRef.current = setTimeout(() => {
                if (!isMountedRef.current) return;
                // Reload LB2 and wait for data
                if (lb2VisibleRef.current) {
                  console.log("[CYCLE] Reloading LB2");
                  lb2DataEventCountRef.current = 0; // Reset counter before waiting
                  waitingForLb2DataRef.current = true;
                  lb2VisibleRef.current.trigger(HostEvent.Reload).catch((err) => {
                    console.error("Error reloading LB2:", err);
                    waitingForLb2DataRef.current = false;
                    setVisibleLiveboard("lb2");
                  });
                }
              }, wait_time);
            } else {
              console.log(`[CYCLE ${cycleCountRef.current}] Reached max cycles (${maxCycles}). Stopping rotation.`);
            }
          }
        }
      }
    };
    
    const handleLb2Data = () => {
      if (waitingForLb2DataRef.current && isMountedRef.current) {
        // Increment the event counter
        lb2DataEventCountRef.current += 1;
        console.log(`[EVENT] LB2 Data event ${lb2DataEventCountRef.current}/${expectedDataEvents2} received`);
        
        // Check if we've received all expected events
        if (lb2DataEventCountRef.current >= expectedDataEvents2) {
          console.log("[EVENT] LB2 all expected Data events received, swapping to LB2");
          waitingForLb2DataRef.current = false;
          lb2DataEventCountRef.current = 0; // Reset counter
          setVisibleLiveboard("lb2");
          // Schedule next swap after wait_time
          waitTimeoutRef.current = setTimeout(() => {
            if (!isMountedRef.current) return;
            // Reload LB1 and wait for data
            if (lb1VisibleRef.current) {
              console.log("[CYCLE] Reloading LB1");
              lb1DataEventCountRef.current = 0; // Reset counter before waiting
              waitingForLb1DataRef.current = true;
              lb1VisibleRef.current.trigger(HostEvent.Reload).catch((err) => {
                console.error("Error reloading LB1:", err);
                waitingForLb1DataRef.current = false;
                setVisibleLiveboard("lb1");
              });
            }
          }, wait_time);
        }
      }
    };
    
    // Set up listeners when refs become available
    const setupListeners = () => {
      if (lb1VisibleRef.current) {
        console.log("[SETUP] Setting up LB1 Data event listener");
        lb1VisibleRef.current.on(EmbedEvent.Data, handleLb1Data);
      }
      if (lb2VisibleRef.current) {
        console.log("[SETUP] Setting up LB2 Data event listener");
        lb2VisibleRef.current.on(EmbedEvent.Data, handleLb2Data);
      }
    };
    
    // Try immediately, then retry after a delay
    setupListeners();
    const timer = setTimeout(() => {
      console.log("[SETUP] Retrying listener setup");
      setupListeners();
    }, 1000);
    
    return () => {
      clearTimeout(timer);
      // Cleanup event listeners
      if (lb1VisibleRef.current) {
        lb1VisibleRef.current.off(EmbedEvent.Data, handleLb1Data);
      }
      if (lb2VisibleRef.current) {
        lb2VisibleRef.current.off(EmbedEvent.Data, handleLb2Data);
      }
    };
  }, [wait_time, maxCycles, expectedDataEvents1, expectedDataEvents2]);
  
  // Initial load: wait for LB1 data events to complete before starting rotation
  useEffect(() => {
    isMountedRef.current = true;
    let retryTimeout: NodeJS.Timeout | null = null;
    let retryCount = 0;
    const maxRetries = 20; // Maximum 10 seconds of retries (20 * 500ms)
    
    // Wait for refs to be ready before starting initial load
    const startInitialLoad = () => {
      if (!lb1VisibleRef.current) {
        retryCount++;
        if (retryCount >= maxRetries) {
          console.error("[INIT] LB1 ref not available after max retries");
          return;
        }
        console.log(`[INIT] LB1 ref not ready yet, retrying... (${retryCount}/${maxRetries})`);
        retryTimeout = setTimeout(startInitialLoad, 500);
        return;
      }
      
      console.log("[INIT] Starting initial load - waiting for LB1 data events");
      // Start waiting for LB1 data events
      lb1DataEventCountRef.current = 0; // Reset counter
      waitingForLb1DataRef.current = true;
    };
    
    // Wait a bit before starting to ensure refs are set
    const delayedStart = setTimeout(() => {
      startInitialLoad();
    }, 2000);
    
    return () => {
      isMountedRef.current = false;
      clearTimeout(delayedStart);
      if (retryTimeout) {
        clearTimeout(retryTimeout);
      }
      if (waitTimeoutRef.current) {
        clearTimeout(waitTimeoutRef.current);
      }
    };
  }, []);
  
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
          frameParams={{ width: "100%", height: "100%" }}
          isLiveboardCompactHeaderEnabled={true}
        />
        <LiveboardEmbed
          ref={lb2PreRenderRef}
          liveboardId={lb2}
          preRenderId={lb2PreRenderId}
          frameParams={{ width: "100%", height: "100%" }}
          isLiveboardCompactHeaderEnabled={true}
        />
      </div>

      {/* Main Content - Analytics Dashboard */}
      <section className="pb-8 pt-0" style={{ backgroundColor: settings.style.backgroundColor }}>
        <div className="w-full px-2 sm:px-4 lg:px-6">
          {/* Debug: Current Liveboard */}
          {showDebugIndicator && (
            <div className="text-sm font-mono text-gray-500 mb-2">
              Current: {visibleLiveboard}
            </div>
          )}
          {/* Rotating Liveboard Embeds */}
          <div className="mb-6 relative" style={{ height: "calc(100vh - 200px)" }}>
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden h-full">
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
                  ref={lb1VisibleRef}
                  liveboardId={lb1}
                  frameParams={{ width: "100%", height: "100%" }}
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
                  ref={lb2VisibleRef}
                  liveboardId={lb2}
                  frameParams={{ width: "100%", height: "100%" }}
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
          expectedDataEvents: 10,
        };
        
        const lb1 = rotatingConfig.liveboard1Id;
        const lb2 = rotatingConfig.liveboard2Id;
        const wait_time = rotatingConfig.waitTimeSeconds * 1000; // Convert seconds to milliseconds
        const maxCycles = rotatingConfig.maxCycles;
        const showDebugIndicator = rotatingConfig.showDebugIndicator;
        const expectedDataEvents = rotatingConfig.expectedDataEvents || 10;
        // Use the same value for both liveboards
        const expectedDataEvents1 = expectedDataEvents;
        const expectedDataEvents2 = expectedDataEvents;
        
        return (
          <UserContext.Consumer>
            {({ user }) => (
              <RotatingLiveboardsContent
                lb1={lb1}
                lb2={lb2}
                wait_time={wait_time}
                maxCycles={maxCycles}
                showDebugIndicator={showDebugIndicator}
                expectedDataEvents1={expectedDataEvents1}
                expectedDataEvents2={expectedDataEvents2}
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
