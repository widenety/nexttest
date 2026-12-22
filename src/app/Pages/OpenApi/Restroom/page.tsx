
'use client';

import React from 'react';
import { useEffect, useState, useRef } from 'react';
import { Map, MapMarker, CustomOverlayMap, useKakaoLoader } from 'react-kakao-maps-sdk';

/** -- 부산 화장실 데이터 타입 */
interface Restroom {
	MNG_NO: string;                 // ** 관리번호
	RSTRM_NM: string;               // ** 화장실명
	OPN_HR: string;                 // ** 개방시간
	OPN_HR_DTL: string;             // ** 상세 개방시간
	LCTN_LOTNO_ADDR: string;        // ** 지번주소
	LCTN_ROAD_NM_ADDR: string;      // ** 도로명주소
	ADDRESS: string;                // ** 정제된 대표주소
	ROAD_ADDRESS?: string;          // ** 정제된 도로명주소
	LOT_ADDRESS?: string;           // ** 정제된 지번주소
	LAT?: number | null;            // ** 위도
	LNG?: number | null;            // ** 경도
}

export default function Restroom() {

	/* ==============================
	* CustomOverlay 셋팅
	================================= */
	const [ closedOverlay, setClosedOverlay ] = useState<string[]>( [] );

	/* ==============================
	* Kakao map Loader
	================================= */
	const [ loading, error ] = useKakaoLoader( {
		appkey: process.env.NEXT_PUBLIC_KAKAOMAP_API_KEY ?? '',
		libraries: [ 'services' ],
	} );

	/* ==============================
	* Data State
	================================= */
	const [ restroomData, setRestroomData ] = useState<Restroom[]>( [] );

	/* ==============================
	* 1. 주소 정제 함수
	================================= */
	const cleanAddress = ( address?: string ): string => {
		return ( address || '' )
			.split( ',' )[ 0 ]                  // ** 쉼표 뒤의 내용 제거
			.replace( /\([^)]*\)/g, '' )       // ** 괄호 및 괄호 안의 내용 제거
			.replace( /\s+/g, ' ' )            // ** 연속 공백 정리
			.trim();                         // ** 앞뒤 공백 제거
	};

	/* ==============================
	* 2. 부산시 화장실 API 호출
	* 주소 정제 및 부산 지역 필터링
	================================= */
	useEffect( () => {

		if ( loading || error ) return;

		let cancelled = false;

		const getRestroomData = async () => {

			try {

				const url = new URL(
					'https://apis.data.go.kr/1741000/public_restroom_info_v2/info_v2'
				);

				url.searchParams.set(
					'serviceKey',
					decodeURIComponent(
						process.env.NEXT_PUBLIC_BUSAN_TOILET_API_KEY ?? ''
					)
				);

				url.searchParams.set( 'pageNo', '1' );
				url.searchParams.set( 'numOfRows', '9999' );
				url.searchParams.set( 'resultType', 'json' );

				const response = await fetch( url.toString() );

				if ( !response.ok ) {
					throw new Error( '화장실 API 호출 실패' );
				}

				const data = await response.json();

				const items = data.response?.body?.items?.item ?? [];

				const result: Restroom[] = Array.isArray( items )
					? items
					: [ items ];

				/* ==============================
				* 3. 주소 정제 및 부산 지역 필터링
				================================= */
				const filteredData: Restroom[] = result
					.map( ( item: Restroom ) => {

						const roadAddress = cleanAddress(
							item.LCTN_ROAD_NM_ADDR
						);

						const lotAddress = cleanAddress(
							item.LCTN_LOTNO_ADDR
						);

						return {
							...item,

							// ** 대표주소: 도로명 우선, 없으면 지번
							ADDRESS: roadAddress || lotAddress,

							// ** 두 주소 모두 보존
							ROAD_ADDRESS: roadAddress,
							LOT_ADDRESS: lotAddress,
						};

					} )
					.filter(
						( item: Restroom ) =>
							item.ADDRESS.startsWith( '부산' )
					);

				console.log( '부산 지역 필터링:', filteredData.length );

				/* ==============================
				* 4. 주소를 위도 / 경도로 변환
				================================= */

				const geocoder = new kakao.maps.services.Geocoder();

				// ** 주소 검색 함수
				const searchAddress = (
					address: string
				): Promise<{
					lat: number | null;
					lng: number | null;
				}> => {

					return new Promise( ( resolve ) => {

						geocoder.addressSearch(
							address,
							( result, status ) => {

								if (
									status === kakao.maps.services.Status.OK &&
									result[ 0 ]
								) {

									resolve( {
										lat: Number( result[ 0 ].y ),
										lng: Number( result[ 0 ].x ),
									} );

								} else {

									resolve( {
										lat: null,
										lng: null,
									} );

								}

							}
						);

					} );

				};

				// ** 개별 화장실 주소 변환 함수
				const geocodeItem = async (
					item: Restroom
				): Promise<Restroom> => {

					// 도로명 주소 우선, 실패 시 지번 주소
					const addressList = [
						item.ROAD_ADDRESS,
						item.LOT_ADDRESS,
					].filter(
						( address, index, self ) =>
							!!address &&
							self.indexOf( address ) === index
					) as string[];

					for ( const address of addressList ) {

						const result = await searchAddress( address );

						if (
							result.lat !== null &&
							result.lng !== null
						) {

							return {
								...item,
								LAT: result.lat,
								LNG: result.lng,
							};

						}

					}

					// ** 도로명 / 지번 주소 모두 실패
					console.warn(
						'주소 변환 최종 실패:',
						item.ADDRESS,
						{
							도로명주소: item.ROAD_ADDRESS,
							지번주소: item.LOT_ADDRESS,
						}
					);

					return {
						...item,
						LAT: null,
						LNG: null,
					};

				};

				/* ==============================
				* 5. 10개씩 나눠서 주소 변환
				================================= */

				const geocodedData: Restroom[] = [];

				for (
					let i = 0;
					i < filteredData.length;
					i += 10
				) {

					// ** 컴포넌트 언마운트 시 중단
					if ( cancelled ) return;

					// ** 10개씩 분할
					const chunk = filteredData.slice( i, i + 10 );

					// ** 그룹 내 병렬 실행
					const converted = await Promise.all(
						chunk.map( ( item: Restroom ) =>
							geocodeItem( item )
						)
					);

					geocodedData.push( ...converted );

					// ** 다음 그룹 실행 전 100ms 대기
					if ( i + 10 < filteredData.length ) {
						await new Promise( resolve =>
							setTimeout( resolve, 100 )
						);
					}

					// ** 진행 상황 확인
					console.log(
						`주소 변환 진행: ${ geocodedData.length } / ${ filteredData.length }`
					);

				}

				/* ==============================
				* 6. 최종 데이터 저장
				================================= */

				if ( !cancelled ) {

					setRestroomData( geocodedData );

					console.group( 'Restroom Data' );

					console.log( '최종 데이터:', geocodedData );

					console.log(
						'전체 데이터:',
						geocodedData.length
					);

					console.log(
						'좌표 변환 성공:',
						geocodedData.filter(
							item =>
								item.LAT != null &&
								item.LNG != null
						).length
					);

					console.log(
						'좌표 변환 실패:',
						geocodedData.filter(
							item =>
								item.LAT == null ||
								item.LNG == null
						).length
					);

					console.groupEnd();

				}

			} catch ( error: unknown ) {

				if ( !cancelled ) {
					console.error(
						'부산 화장실 API 오류:',
						error
					);
				}

			}

		};

		getRestroomData();

		return () => {
			cancelled = true;
		};

	}, [ loading, error ] );

	/* ==============================
	* 페이지 오픈 시 실제 현재 위치로 설정
	================================= */

	const [ center, setCenter ] = useState( {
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

				// ** 현재 위치까지 부드럽게 이동
				if ( mapRef.current ) {

					mapRef.current.panTo(
						new kakao.maps.LatLng(
							location.lat,
							location.lng
						)
					);

				}

			},

			( error ) => {

				console.error(
					'현재 위치 확인 실패:',
					error
				);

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

			<Map
				level={3}
				center={center}
				className="mapCore"
				onCreate={( map ) => {
					mapRef.current = map;
				}}
			>

				{/* ==============================
                * 나의 현재 위치
                ================================= */}

				<CustomOverlayMap
					position={center}
					yAnchor={0.5}
				>

					<div className="myLocation">
						<span>내위치</span>
					</div>

				</CustomOverlayMap>

				{/* ==============================
                * 화장실 마커 및 커스텀 오버레이
                ================================= */}

				{restroomData.map( ( item ) => {

					const seq = item.MNG_NO;
					const name = item.RSTRM_NM;
					const lat = item.LAT;
					const lng = item.LNG;
					const opnHr = item.OPN_HR;
					const opnHrDtl = item.OPN_HR_DTL;

					// ** 좌표 변환 실패 데이터 제외
					if ( lat == null || lng == null ) return null;

					return (

						<React.Fragment key={seq}>

							{/* 기본 카카오 마커 */}

							<MapMarker
								position={{ lat, lng }}
								title={name}
								onClick={() =>
									setClosedOverlay( prev =>
										prev.filter( value => value !== seq )
									)
								}
							/>

							{/* 커스텀 오버레이 */}

							{!closedOverlay.includes( seq ) && (

								<CustomOverlayMap position={{ lat, lng }} yAnchor={2} >
									<div className="customOverlay RestroomOverlay">
										<button onClick={() => setClosedOverlay( prev => [ ...prev, seq ] )} ><span className="blind">닫기</span></button>

										<div
											className={`txt ${ opnHr === '정시'
												? 'time'
												: opnHr === '상시'
													? 'always'
													: ''
												}`}
										>

											<p className="title">
												{name}
											</p>

											<div className="opnMark">
												{opnHr && <p>{opnHr}</p>}
											</div>

											{opnHrDtl?.trim() && (

												<div className="opnDtl">
													<p>{opnHrDtl}</p>
												</div>

											)}

										</div>

									</div>

								</CustomOverlayMap>

							)}

						</React.Fragment>

					);

				} )}

			</Map>

			{/* ==============================
            * 데이터 통계
            ================================= */}

			<div className="ssgap"></div>

			<p>데이터 개수: {restroomData.length}</p>

			<p>
				좌표 변환 성공: {
					restroomData.filter(
						item =>
							item.LAT != null &&
							item.LNG != null
					).length
				}
			</p>

			<p>
				좌표 변환 실패: {
					restroomData.filter(
						item =>
							item.LAT == null ||
							item.LNG == null
					).length
				}
			</p>

			<div className="ssgap"></div>

			{/* ==============================
            * 전체 데이터 출력
            ================================= */}

			{restroomData.map( ( item ) => {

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

			} )}

		</div>

	);

}