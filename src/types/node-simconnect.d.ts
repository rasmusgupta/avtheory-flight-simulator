declare module 'node-simconnect' {
  export const Protocol: {
    FSX_SP2: any;
    KittyHawk: any;
  };
  
  export function open(appName: string, protocol: any): Promise<{
    recvOpen: {
      applicationName: string;
      applicationVersion: string;
      simConnectVersion: string;
      simConnectBuildVersion: string;
    };
    requestDataOnSimObject: (options: {
      requestID: number;
      objectID: number;
      period: string;
      dataDefinition: Array<{
        datumName: string;
        unitsName: string;
        datumType: string;
      }>;
    }, callback: (error: any, data: any) => void) => void;
  }>;
}