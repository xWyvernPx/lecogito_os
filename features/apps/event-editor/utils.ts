import exifr from 'exifr';

// Helper to convert EXIF DMS to Decimal
export const convertDMSToDD = (dms: number[], ref: string) => {
    let dd = dms[0] + dms[1] / 60 + dms[2] / 3600;
    if (ref === "S" || ref === "W") {
        dd = dd * -1;
    }
    return dd;
};

export const extractGPS = (file: File): Promise<{ lat: number; lng: number } | undefined> => {
    return new Promise((resolve) => {
        if (!file || file.size === 0) {
            resolve(undefined);
            return;
        }
        let settled = false;
        const finish = (value: { lat: number; lng: number } | undefined) => {
            if (!settled) {
                settled = true;
                clearTimeout(timer);
                resolve(value);
            }
        };
        const timer = setTimeout(() => finish(undefined), 1500);

        exifr.gps(file)
            .then((coords) => {
                if (
                    coords &&
                    typeof coords.latitude === 'number' &&
                    typeof coords.longitude === 'number' &&
                    Number.isFinite(coords.latitude) &&
                    Number.isFinite(coords.longitude)
                ) {
                    finish({ lat: coords.latitude, lng: coords.longitude });
                } else {
                    finish(undefined);
                }
            })
            .catch((e) => {
                console.error("EXIF Parsing Error", e);
                finish(undefined);
            });
    });
};
