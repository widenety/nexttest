'use client';
import { Map, MapMarker, useKakaoLoader } from 'react-kakao-maps-sdk';
export default function Protest() {
	const [ loading, error ] = useKakaoLoader( {
		appkey: process.env.NEXT_PUBLIC_KAKAOMAP_API_KEY ?? "",
	} );
	if ( loading ) return <div>Kakao map Api Loading</div>;
	if ( error ) return <div>Kakao map Api Error</div>;
	return (
		<div>
			OpenApi &gt; Protest
			<Map
				level={3}
				center={{ lat: 35.16056059841513, lng: 129.03498841807948 }}
				style={{ width: '100%', height: '360px' }}
			>
				<MapMarker position={{ lat: 35.16056059841513, lng: 129.03498841807948 }}>
					<div style={{ color: '#000' }}>Hello World!</div>
				</MapMarker>
			</Map>
		</div>
	);
}
