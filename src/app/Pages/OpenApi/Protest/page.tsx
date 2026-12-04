'use client';
import { useEffect, useState } from 'react';
import { Map, MapMarker, useKakaoLoader } from 'react-kakao-maps-sdk';

/** -- 부산 축제 데이터 타입 */
interface Festival {
	UC_SEQ: number;
	MAIN_TITLE: string;
	PLACE: string;
	GUGUN_NM: string;
	LAT: string;
	LNG: string;
	ADDR1: string;
	MAIN_IMG_NORMAL: string;
}
export default function Protest() {

	/* ==============================
	* 부산시 행사정보 Api 호출
	================================= */
	const [ festivalData, setFestivalData ] = useState<Festival[]>( [] );
	useEffect( () => {
		console.log( "process.env.NEXT_PUBLIC_PUBLIC_DATA_API_KEY : ", process.env.NEXT_PUBLIC_PUBLIC_DATA_API_KEY );
		const getFestivalData = async () => {
			try {
				const url = new URL(
					'https://apis.data.go.kr/6260000/FestivalService/getFestivalKr'
				);
				url.searchParams.set(
					'serviceKey',
					decodeURIComponent( process.env.NEXT_PUBLIC_PUBLIC_DATA_API_KEY ?? '' )
				);
				url.searchParams.set( 'pageNo', '1' );
				url.searchParams.set( 'numOfRows', '100' );
				url.searchParams.set( 'resultType', 'json' );
				const response = await fetch( url.toString() );
				if ( !response.ok ) {
					throw new Error( '축제 API 호출 실패' );
				}

				const data = await response.json();
				const items =
					data.getFestivalKr?.item ??
					data.getFestivalKrResponse?.body?.items?.item ??
					[];
				const result = Array.isArray( items ) ? items : [ items ];
				console.log( '부산 축제 정보:', result );
				setFestivalData( result );
			} catch ( error: unknown ) {
				console.error( '부산 축제 API 오류:', error );
			}
		};
		getFestivalData();
	}, [] );

	/* ==============================
	* Kakao map Loader
	================================= */
	const [ loading, error ] = useKakaoLoader( {
		appkey: process.env.NEXT_PUBLIC_KAKAOMAP_API_KEY ?? "",
	} );
	if ( loading ) return <div>Kakao map Api Loading</div>;
	if ( error ) return <div>Kakao map Api Error</div>;

	return (
		<div className="kMap">
			<Map
				level={5}
				center={{ lat: 35.16056059841513, lng: 129.03498841807948 }}
				className='mapCore'
			>
				<MapMarker position={{ lat: 35.16056059841513, lng: 129.03498841807948 }} >
					<div>Hello World!</div>
				</MapMarker>
			</Map>
		</div>
	);
}
