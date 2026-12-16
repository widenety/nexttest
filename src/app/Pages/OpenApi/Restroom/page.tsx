
'use client';
import React from 'react';
import { useEffect, useState, useRef } from 'react';
import { Map, MapMarker, CustomOverlayMap, useKakaoLoader } from 'react-kakao-maps-sdk';

/** -- 부산 화장실 데이터 타입 */
interface Restroom {
	MNG_NO: string;				// ** 관리번호
	RSTRM_NM: string;			// ** 화장실명
	OPN_HR: string;				// ** 개방시간
	OPN_HR_DTL: string;			// ** 상세 개방시간
	LCTN_LOTNO_ADDR: string;	// ** 지번주소
	LCTN_ROAD_NM_ADDR: string;	// ** 도로명주소
	ADDRESS: string;			// ** 정제된 주소
	LAT?: number | null;		// ** 위도
	LNG?: number | null;		// ** 경도
}

export default function Restroom() {
	/* ==============================
	* CustomOverlay 셋팅.
	================================= */
	const [ closedOverlay, setClosedOverlay ] = useState<string[]>( [] );

	/* ==============================
	* Kakao map Loader
	================================= */
	const [ loading, error ] = useKakaoLoader( {
		appkey: process.env.NEXT_PUBLIC_KAKAOMAP_API_KEY ?? "",
		libraries: [ 'services' ],
	} );

	/* ==============================
	* Data State
	================================= */
	const [ restroomData, setRestroomData ] = useState<Restroom[]>( [] );

	/* ==============================
	* 부산시 화장실 API 호출
	* 주소 정제 및 위도 / 경도 변환
	================================= */
	useEffect( () => {
		if ( loading || error ) return;
		let cancelled = false;
		const getRestroomData = async () => {
			try {
				const url = new URL( 'https://apis.data.go.kr/1741000/public_restroom_info_v2/info_v2' );
				url.searchParams.set( 'serviceKey', decodeURIComponent( process.env.NEXT_PUBLIC_BUSAN_TOILET_API_KEY ?? '' ) );
				url.searchParams.set( 'pageNo', '1' );
				url.searchParams.set( 'numOfRows', '9999' );
				url.searchParams.set( 'resultType', 'json' );
				const response = await fetch( url.toString() );
				if ( !response.ok ) {
					throw new Error( '화장실 API 호출 실패' );
				}
				const data = await response.json();
				const items = data.response?.body?.items?.item ?? [];
				const result = Array.isArray( items ) ? items : [ items ];
				console.log( "result : ", result );

				/* ==============================
				* 1. 주소 정제 및 부산 지역 필터링
				================================= */
				const filteredData = result
					.map( ( item: Restroom ) => {
						const address = item.LCTN_ROAD_NM_ADDR?.trim()
							|| item.LCTN_LOTNO_ADDR?.trim()
							|| '';
						return {
							...item,
							ADDRESS: address,
						};
					} )
					.filter( ( item: Restroom ) => item.ADDRESS.startsWith( '부산' ) );

				/* ==============================
				* 2. 주소를 위도 / 경도로 변환
				================================= */
				const geocoder = new kakao.maps.services.Geocoder();
				const geocodedData = await Promise.all(
					filteredData.map( ( item: Restroom ) => {
						return new Promise<Restroom>( ( resolve ) => {
							geocoder.addressSearch( item.ADDRESS, ( result, status ) => {
								if ( status === kakao.maps.services.Status.OK && result[ 0 ] ) {
									resolve( {
										...item,
										LAT: Number( result[ 0 ].y ),
										LNG: Number( result[ 0 ].x ),
									} );
								} else {
									console.warn( '주소 좌표 변환 실패:', item.ADDRESS, status );
									resolve( {
										...item,
										LAT: null,
										LNG: null,
									} );
								}
							} );
						} );
					} )
				);

				/* ==============================
				* 3. 최종 데이터 저장
				================================= */
				if ( !cancelled ) {
					setRestroomData( geocodedData );
					console.group( 'Restroom Data' );
					console.log( '최종 데이터:', geocodedData );
					console.log( '데이터 개수:', geocodedData.length );
					console.groupEnd();
				}
			} catch ( error: unknown ) {
				console.error( '부산 화장실 API 오류:', error );
			}
		};
		getRestroomData();
		return () => {
			cancelled = true;
		};
	}, [ loading, error ] );

	/* ==============================
	* 페이지 오픈시 실제 현재의 위치로 설정
	================================= */
	const [ center, setCenter ] = useState( {	/** -- 부산시청 */
		lat: 35.17974667859554,
		lng: 129.0750570891072,
	} );
	const mapRef = useRef<kakao.maps.Map | null>( null );
	useEffect( () => {
		if ( !navigator.geolocation ) {
			alert( '현재 위치 기능을 지원하지 않는 브라우저입니다.' );
			return;
		}

		navigator.geolocation.getCurrentPosition(
			( position ) => {
				const location = {
					lat: position.coords.latitude,
					lng: position.coords.longitude,
				};
				setCenter( location );

				// 현재 지도 위치에서 내 위치까지 부드럽게 이동
				if ( mapRef.current ) {
					mapRef.current.panTo(
						new kakao.maps.LatLng( location.lat, location.lng )
					);
				}
			},
			( error ) => {
				console.error( '현재 위치 확인 실패:', error );
				alert( '현재 위치를 확인할 수 없습니다.' );
			},
			{
				enableHighAccuracy: true,
				timeout: 10000,
				maximumAge: 0,
			}
		);
	}, [] );

	/* ==============================
	* Kakao map Loading
	================================= */
	if ( loading ) return <div>Kakao map Api Loading</div>;
	if ( error ) return <div>Kakao map Api Error</div>;

	/* ==============================
	* Render
	================================= */
	return (
		<div className="kMap">
			<Map level={3} center={center} className='mapCore' onCreate={( map ) => { mapRef.current = map; }}>
				{/* ==============================
				* 나의 현재 위치
				================================= */}
				<CustomOverlayMap position={center} yAnchor={0.5}>
					<div className="myLocation">
						<span>내위치</span>
					</div>
				</CustomOverlayMap>
				{
					restroomData.map( ( item ) => {
						const seq = item.MNG_NO;
						const name = item.RSTRM_NM;
						const lat = item.LAT;
						const lng = item.LNG;
						const opnHr = item.OPN_HR;
						const opnHrDtl = item.OPN_HR_DTL;
						if ( lat == null || lng == null ) return null;	// ** 좌표 변환 실패 데이터 제외
						return (
							<React.Fragment key={seq} >
								{/* 기본 카카오톡 마커 */}
								<MapMarker key={seq} position={{ lat, lng, }} title={name} onClick={() => setClosedOverlay( closedOverlay.filter( ( value ) => value !== seq ) )} />

								{/* 커스텀오버레이 */}
								{
									!closedOverlay.includes( seq ) && (
										<CustomOverlayMap position={{ lat, lng }} yAnchor={2}>
											<div className="customOverlay RestroomOverlay">
												<button onClick={() => setClosedOverlay( [ ...closedOverlay, seq ] )}>
													<span className='blind'>닫기</span>
												</button>
												<div className={`txt ${ opnHr === '정시' ? 'time' : opnHr === '상시' ? 'always' : '' }`}>
													<p className="title">{name}</p>
													<div className="opnMark">{opnHr && <p>{opnHr}</p>}</div>
													{opnHrDtl?.trim() && ( <div className="opnDtl"> <p>{opnHrDtl}</p> </div> )}
												</div>
											</div>
										</CustomOverlayMap>
									)
								}
							</React.Fragment>
						);
					} )
				}
			</Map>
			<div className="ssgap"></div>
			<p>데이터 개수: {restroomData.length}</p>
			<p>좌표 변환 성공: {restroomData.filter( item => item.LAT != null && item.LNG != null ).length}</p>
			<p>좌표 변환 실패: {restroomData.filter( item => item.LAT == null || item.LNG == null ).length}</p>
			<div className="ssgap"></div>
			{
				restroomData.map( ( item ) => {
					const seq = item.MNG_NO;
					const name = item.RSTRM_NM;
					const opnHr = item.OPN_HR;
					const opnHrDtl = item.OPN_HR_DTL;
					const address = item.ADDRESS;
					const lat = item.LAT;
					const lng = item.LNG;
					return (
						<div key={seq}>
							<div style={{ fontSize: '12px' }}>
								{seq} / {name} / {opnHr} / {opnHrDtl}
								/ <strong>최종주소</strong> : {address}
								/ 위도: {lat ?? '변환 실패'}
								/ 경도: {lng ?? '변환 실패'}
							</div>
						</div>
					);
				} )
			}
		</div>
	);
}
