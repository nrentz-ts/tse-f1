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
  settings: any;
  user: any;
}> = ({ lb1, lb2, wait_time, maxCycles, showDebugIndicator, settings, user }) => {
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
  
  // Refs to track data event timeouts (waiting for last Data event)
  const lb1DataTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lb2DataTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const waitingForLb1DataRef = useRef<boolean>(false);
  const waitingForLb2DataRef = useRef<boolean>(false);
  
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
      console.log("[EVENT] LB1 Data event received, waitingForLb1Data:", waitingForLb1DataRef.current);
      if (waitingForLb1DataRef.current && isMountedRef.current) {
        console.log("[EVENT] LB1 Data event received, resetting 1s timer");
        // Clear existing timeout
        if (lb1DataTimeoutRef.current) {
          clearTimeout(lb1DataTimeoutRef.current);
        }
        // Set new timeout - if no more events come in 1 second, this was the last one
        // Data events typically fire in quick succession, so 1s is sufficient
        lb1DataTimeoutRef.current = setTimeout(() => {
          if (waitingForLb1DataRef.current && isMountedRef.current) {
            console.log("[EVENT] LB1 last Data event received, swapping to LB1");
            waitingForLb1DataRef.current = false;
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
        }, 1000);
      }
    };
    
    const handleLb2Data = () => {
      console.log("[EVENT] LB2 Data event received, waitingForLb2Data:", waitingForLb2DataRef.current);
      if (waitingForLb2DataRef.current && isMountedRef.current) {
        console.log("[EVENT] LB2 Data event received, resetting 1s timer");
        // Clear existing timeout
        if (lb2DataTimeoutRef.current) {
          clearTimeout(lb2DataTimeoutRef.current);
        }
        // Set new timeout - if no more events come in 1 second, this was the last one
        // Data events typically fire in quick succession, so 1s is sufficient
        lb2DataTimeoutRef.current = setTimeout(() => {
          if (waitingForLb2DataRef.current && isMountedRef.current) {
            console.log("[EVENT] LB2 last Data event received, swapping to LB2");
            waitingForLb2DataRef.current = false;
            setVisibleLiveboard("lb2");
            // Schedule next swap after wait_time
            waitTimeoutRef.current = setTimeout(() => {
              if (!isMountedRef.current) return;
              // Reload LB1 and wait for data
              if (lb1VisibleRef.current) {
                console.log("[CYCLE] Reloading LB1");
                waitingForLb1DataRef.current = true;
                lb1VisibleRef.current.trigger(HostEvent.Reload).catch((err) => {
                  console.error("Error reloading LB1:", err);
                  waitingForLb1DataRef.current = false;
                  setVisibleLiveboard("lb1");
                });
              }
            }, wait_time);
          }
        }, 1000);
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
      // Cleanup timeouts
      if (lb1DataTimeoutRef.current) {
        clearTimeout(lb1DataTimeoutRef.current);
      }
      if (lb2DataTimeoutRef.current) {
        clearTimeout(lb2DataTimeoutRef.current);
      }
    };
  }, [wait_time, maxCycles]);
  
  // Rotation cycle logic: reload hidden liveboard, wait for last Data event, then swap
  useEffect(() => {
    isMountedRef.current = true;
    let retryTimeout: NodeJS.Timeout | null = null;
    let initialTimeout: NodeJS.Timeout | null = null;
    let retryCount = 0;
    const maxRetries = 20; // Maximum 10 seconds of retries (20 * 500ms)
    
    // Wait for refs to be ready before starting rotation
    const startRotation = () => {
      if (!lb1VisibleRef.current || !lb2VisibleRef.current) {
        retryCount++;
        if (retryCount >= maxRetries) {
          console.error("[INIT] Refs not available after max retries, starting anyway");
          // Start anyway - refs might become available later
          initialTimeout = setTimeout(() => {
            if (lb2VisibleRef.current) {
              console.log("[INIT] Starting CYCLE 1 - reloading LB2");
              waitingForLb2DataRef.current = true;
              lb2VisibleRef.current.trigger(HostEvent.Reload).catch((err) => {
                console.error("Error reloading LB2:", err);
                waitingForLb2DataRef.current = false;
                if (isMountedRef.current) {
                  setVisibleLiveboard("lb2");
                }
              });
            }
          }, wait_time);
          return;
        }
        console.log(`[INIT] Refs not ready yet, retrying... (${retryCount}/${maxRetries})`);
        retryTimeout = setTimeout(startRotation, 500);
        return;
      }
      
      console.log("[INIT] Refs ready, starting rotation");
      // Start the rotation cycle after initial wait
      console.log("[INIT] Starting rotation - initial wait", wait_time, "ms before first cycle");
      initialTimeout = setTimeout(() => {
        console.log("[INIT] Starting CYCLE 1 - reloading LB2");
        // Reload LB2 while it's hidden, then wait for last Data event
        if (lb2VisibleRef.current) {
          console.log("[INIT] Setting waitingForLb2Data to true");
          waitingForLb2DataRef.current = true;
          console.log("[INIT] Triggering LB2 reload");
          lb2VisibleRef.current.trigger(HostEvent.Reload).catch((err) => {
            console.error("Error reloading LB2:", err);
            waitingForLb2DataRef.current = false;
            // If reload fails, swap anyway
            if (isMountedRef.current) {
              setVisibleLiveboard("lb2");
            }
          });
        } else {
          console.error("[INIT] LB2 ref not available");
        }
      }, wait_time);
    };
    
    // Wait a bit longer before starting to ensure refs are set
    const delayedStart = setTimeout(() => {
      startRotation();
    }, 2000);
    
    return () => {
      isMountedRef.current = false;
      clearTimeout(delayedStart);
      if (retryTimeout) {
        clearTimeout(retryTimeout);
      }
      if (initialTimeout) {
        clearTimeout(initialTimeout);
      }
      if (waitTimeoutRef.current) {
        clearTimeout(waitTimeoutRef.current);
      }
      if (lb1DataTimeoutRef.current) {
        clearTimeout(lb1DataTimeoutRef.current);
      }
      if (lb2DataTimeoutRef.current) {
        clearTimeout(lb2DataTimeoutRef.current);
      }
    };
  }, [wait_time]);
  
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
                  ref={lb1VisibleRef}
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
                  ref={lb2VisibleRef}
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
