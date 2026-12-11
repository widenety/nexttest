'use client';
import React from 'react';
import { useEffect, useState } from 'react';
import { Map, MapMarker, CustomOverlayMap, useKakaoLoader } from 'react-kakao-maps-sdk';

/** -- 부산 축제 데이터 타입 */
interface Festival {
	UC_SEQ: number;
	MAIN_TITLE: string;
	MAIN_PLACE: string;
	LAT: number;
	LNG: number;
	MAIN_IMG_THUMB: string;
	USAGE_DAY_WEEK_AND_TIME: string;
}
export default function Festival() {

	/* ==============================
	* 부산시 행사정보 Api 호출
	* Data 정제 전
	================================= */
	const [ festivalData, setFestivalData ] = useState<Festival[]>( [] );
	useEffect( () => {
		const getFestivalData = async () => {
			try {
				const url = new URL( 'https://apis.data.go.kr/6260000/FestivalService/getFestivalKr' );
				url.searchParams.set( 'serviceKey', decodeURIComponent( process.env.NEXT_PUBLIC_BUSAN_FESTIVAL_API_KEY ?? '' ) );
				url.searchParams.set( 'pageNo', '1' );
				url.searchParams.set( 'numOfRows', '100' );
				url.searchParams.set( 'resultType', 'json' );
				const response = await fetch( url.toString() );
				if ( !response.ok ) {
					throw new Error( '축제 API 호출 실패' );
				}

				const data = await response.json();
				console.group( "Festival data" );
				console.log( "Festival data : ", data );
				console.groupEnd();
				const items =
					data.getFestivalKr?.item ??
					data.getFestivalKrResponse?.body?.items?.item ??
					[];
				const result = Array.isArray( items ) ? items : [ items ];
				// ** console.log( '부산 축제 정보:', result );
				setFestivalData( result );
			} catch ( error: unknown ) {
				// ** console.error( '부산 축제 API 오류:', error );
			}
		};
		getFestivalData();
	}, [] );

	/* ==============================
	* CustomOverlay 셋팅.
	================================= */
	const [ closedOverlay, setClosedOverlay ] = useState<number[]>( [] );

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
			<Map level={6} center={{ lat: 35.17974667859554, lng: 129.0750570891072 }} className='mapCore' >
				{
					festivalData.map( ( item ) => {
						const seq = item.UC_SEQ;
						const lat = item.LAT;
						const lng = item.LNG;
						if ( !Number.isFinite( lat ) || !Number.isFinite( lng ) ) {
							return null;
						}
						return (
							<React.Fragment key={seq} >
								{/* 기본 카카오톡 마커 */}
								<MapMarker key={seq} position={{ lat, lng }} onClick={() => setClosedOverlay( closedOverlay.filter( ( value ) => value !== seq ) )} />

								{/* 커스텀오버레이 */}
								{
									!closedOverlay.includes( seq ) && (
										<CustomOverlayMap position={{ lat, lng }} yAnchor={1.7}>
											<div className="customOverlay FestivalOverlay">
												<button onClick={() => setClosedOverlay( [ ...closedOverlay, seq ] )}>
													<span className='blind'>닫기</span>
												</button>
												<div className="img">
													<img src={item.MAIN_IMG_THUMB} alt={item.MAIN_TITLE} />
												</div>
												<div className="txt">
													<h3 className='title'>{item.MAIN_TITLE}</h3>
													{
														item.MAIN_PLACE && (
															<p className='place'>{item.MAIN_PLACE}</p>
														)
													}
													{
														item.USAGE_DAY_WEEK_AND_TIME && (
															<p className='period'>{item.USAGE_DAY_WEEK_AND_TIME}</p>
														)
													}
												</div>
											</div>
										</CustomOverlayMap>
									)
								}
							</React.Fragment>
						)
					} )
				}
				{/*
				<MapMarker
					position={{ lat: 35.16056059841513, lng: 129.03498841807948 }}
					onClick={() => setIsOverlay( true )}
				/>
				<CustomOverlayMap position={{ lat: 35.16056059841513, lng: 129.03498841807948 }} yAnchor={2.5}>
					<div className='test1'>Hello World!</div>
				</CustomOverlayMap>
				*/}
			</Map>
		</div>
	);
}
